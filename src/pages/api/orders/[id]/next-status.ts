import { PoolClient } from "pg";
import { withTransaction } from "@/database/database";
import { apiHandler, badRequest } from "@/lib/api";
import CustomError, { METHOD, RESPONSE_CODES } from "@/types/api";
import { OrderStatus, getNextStatus, isOrderStatus } from "@/lib/orderStatus";

type Result = { code: number; body: Record<string, unknown> };

const advanceOrder = async (
  client: PoolClient,
  orderId: number,
  from: OrderStatus
): Promise<Result> => {
  // Lock the order so concurrent requests are serialized
  const order = await client.query(
    "SELECT order_id FROM orders WHERE order_id = $1 FOR UPDATE",
    [orderId]
  );
  if (order.rowCount === 0) {
    throw new CustomError(RESPONSE_CODES.NOT_FOUND, "Order not found");
  }

  // Current status is the latest history row; the current_state flag is not reliable in the seed data
  const { rows } = await client.query(
    `SELECT s.state_name AS status, sh.change_date AS status_date
     FROM state_history sh
     JOIN states s ON s.state_id = sh.state_id
     WHERE sh.order_id = $1
     ORDER BY sh.history_id DESC
     LIMIT 1`,
    [orderId]
  );
  if (rows.length === 0) throw new Error(`Order ${orderId} has no state history`);

  const current = rows[0];
  const next = getNextStatus(current.status);
  if (current.status !== from || !next) {
    // The client acted on a stale status: send the real one so it can update the row
    return {
      code: RESPONSE_CODES.CONFLICT,
      body: {
        error: next
          ? `Order is ${current.status}, not ${from}`
          : `Order is ${current.status}, it has no next status`,
        order_id: orderId,
        status: current.status,
        status_date: current.status_date,
      },
    };
  }

  await client.query(
    "UPDATE state_history SET current_state = FALSE WHERE order_id = $1",
    [orderId]
  );
  const inserted = await client.query(
    `INSERT INTO state_history (order_id, state_id, current_state)
     SELECT $1, state_id, TRUE FROM states WHERE state_name = $2
     RETURNING change_date`,
    [orderId, next]
  );

  return {
    code: RESPONSE_CODES.OK,
    body: { order_id: orderId, status: next, status_date: inserted.rows[0].change_date },
  };
};

export default apiHandler(METHOD.POST, async (req, res) => {
  const orderId = Number(req.query.id);
  if (!Number.isInteger(orderId) || orderId <= 0) throw badRequest("Invalid order id");
  const from = req.body?.from;
  if (!isOrderStatus(from)) throw badRequest("Invalid 'from' status");

  const { code, body } = await withTransaction((client) =>
    advanceOrder(client, orderId, from)
  );
  res.status(code).json(body);
});
