import { getDBConnection } from "@/database/database";
import { CURRENT_STATUS_SQL } from "@/database/queries";
import { apiHandler } from "@/lib/api";
import { METHOD, RESPONSE_CODES } from "@/types/api";

export const ORDERS_QUERY = `
  SELECT o.order_id,
         u.name AS user_name,
         p.model,
         ARRAY(SELECT t.name
               FROM products_tags pt
               JOIN tags t ON t.tag_id = pt.tag_id
               WHERE pt.product_id = p.product_id
               ORDER BY t.name) AS tags,
         o.order_date,
         cs.change_date AS status_date,
         s.state_name   AS status
  FROM orders o
  JOIN users u    ON u.user_id = o.user_id
  JOIN products p ON p.product_id = o.product_id
  JOIN (${CURRENT_STATUS_SQL}) cs ON cs.order_id = o.order_id
  JOIN states s   ON s.state_id = cs.state_id
  ORDER BY o.order_id
`;

export default apiHandler(METHOD.GET, async (_req, res) => {
  const { rows } = await getDBConnection().query(ORDERS_QUERY);
  res.status(RESPONSE_CODES.OK).json(rows);
});
