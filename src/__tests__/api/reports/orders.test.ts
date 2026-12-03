/** @jest-environment node */
import handler, { REPORT_QUERY } from "@/pages/api/reports/orders";
import { getDBConnection } from "@/database/database";
import { mockApi } from "@/test-utils/api";

jest.mock("@/database/database", () => ({
  getDBConnection: jest.fn(),
}));

describe("GET /api/reports/orders", () => {
  const mockQuery = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (getDBConnection as jest.Mock).mockReturnValue({ query: mockQuery });
  });

  it("returns the report rows", async () => {
    const rows = [{ product_id: 12, model: "GLA", year: 2026, month: 4, status: "Delivered", total: 1 }];
    mockQuery.mockResolvedValueOnce({ rows });
    const { req, res } = mockApi();

    await handler(req, res);

    expect(mockQuery).toHaveBeenCalledWith(REPORT_QUERY);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(rows);
  });

  it("groups by position so the product year column is not picked by mistake", () => {
    expect(REPORT_QUERY).toContain("GROUP BY 1, 2, 3, 4, 5");
  });
});
