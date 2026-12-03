/** @jest-environment node */
import handler from "@/pages/api/orders/[id]/next-status";
import { withTransaction } from "@/database/database";
import { mockApi } from "@/test-utils/api";

const mockQuery = jest.fn();

// Run the callback against a fake client; COMMIT/ROLLBACK are covered in database.test.ts
jest.mock("@/database/database", () => ({
  withTransaction: jest.fn((fn) => fn({ query: mockQuery })),
}));

const STATUS_DATE = new Date("2026-11-19T10:00:00Z");

const post = (id: string, from: unknown) =>
  mockApi({ method: "POST", query: { id }, body: { from } });

const orderExists = (currentStatus: string) => {
  mockQuery
    .mockResolvedValueOnce({ rowCount: 1, rows: [{ order_id: 3 }] }) // FOR UPDATE
    .mockResolvedValueOnce({ rows: [{ status: currentStatus, status_date: STATUS_DATE }] });
};

describe("POST /api/orders/[id]/next-status", () => {
  beforeEach(() => {
    mockQuery.mockReset();
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  it.each([
    ["abc", "Pending", "Invalid order id"],
    ["3", "Lost", "Invalid 'from' status"],
    ["3", undefined, "Invalid 'from' status"],
  ])("returns 400 for id=%s from=%s", async (id, from, error) => {
    const { req, res } = post(id, from);

    await handler(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error });
    expect(withTransaction).not.toHaveBeenCalled();
  });

  it("returns 404 when the order does not exist", async () => {
    mockQuery.mockResolvedValueOnce({ rowCount: 0, rows: [] });
    const { req, res } = post("999", "Pending");

    await handler(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: "Order not found" });
  });

  it("returns 409 with the real status when the client is stale", async () => {
    orderExists("Shipped");
    const { req, res } = post("3", "Pending");

    await handler(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      error: "Order is Shipped, not Pending",
      order_id: 3,
      status: "Shipped",
      status_date: STATUS_DATE,
    });
    expect(mockQuery).toHaveBeenCalledTimes(2); // nothing written
  });

  it("returns 409 when the order is already in a final status", async () => {
    orderExists("Delivered");
    const { req, res } = post("3", "Delivered");

    await handler(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ status: "Delivered", error: "Order is Delivered, it has no next status" })
    );
  });

  it("advances to the next status and keeps the current_state flag in sync", async () => {
    const changeDate = new Date("2026-12-03T12:00:00Z");
    orderExists("Pending");
    mockQuery
      .mockResolvedValueOnce({ rowCount: 2 }) // UPDATE current_state = FALSE
      .mockResolvedValueOnce({ rows: [{ change_date: changeDate }] }); // INSERT
    const { req, res } = post("3", "Pending");

    await handler(req, res);

    expect(mockQuery.mock.calls[2][0]).toContain("SET current_state = FALSE");
    expect(mockQuery.mock.calls[3][1]).toEqual([3, "Shipped"]);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ order_id: 3, status: "Shipped", status_date: changeDate });
  });
});
