/** @jest-environment node */
import handler, { ORDERS_QUERY } from "@/pages/api/orders";
import { getDBConnection } from "@/database/database";
import { mockApi } from "@/test-utils/api";

jest.mock("@/database/database", () => ({
  getDBConnection: jest.fn(),
}));

describe("GET /api/orders", () => {
  const mockQuery = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (getDBConnection as jest.Mock).mockReturnValue({ query: mockQuery });
  });

  it("returns 200 with the orders", async () => {
    const orders = [{ order_id: 1, user_name: "John Doe", model: "GLA", tags: ["SUV"], status: "Pending" }];
    mockQuery.mockResolvedValueOnce({ rows: orders });
    const { req, res } = mockApi();

    await handler(req, res);

    expect(mockQuery).toHaveBeenCalledWith(ORDERS_QUERY);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(orders);
  });

  it("returns 500 when the query fails", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    mockQuery.mockRejectedValueOnce(new Error("Database error"));
    const { req, res } = mockApi();

    await handler(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Internal Server Error" });
  });

  it("responds only once with 405 for other methods", async () => {
    const { req, res } = mockApi({ method: "POST" });

    await handler(req, res);

    expect(mockQuery).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(405);
  });
});
