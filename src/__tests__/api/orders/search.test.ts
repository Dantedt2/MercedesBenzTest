/** @jest-environment node */
import handler, { SEARCH_QUERY, parseFilters } from "@/pages/api/orders/search";
import { getDBConnection } from "@/database/database";
import { mockApi } from "@/test-utils/api";

jest.mock("@/database/database", () => ({
  getDBConnection: jest.fn(),
}));

describe("parseFilters", () => {
  it("returns NULL for every missing or empty filter", () => {
    expect(parseFilters({})).toEqual([null, null, null, null, null, null]);
    expect(parseFilters({ model: "", tags: "", gears: " " })).toEqual([null, null, null, null, null, null]);
  });

  it("parses every filter in query order", () => {
    expect(
      parseFilters({
        model: " CLA ",
        description: "quidem",
        tags: "SUV",
        startDate: "2026-01-01",
        endDate: "2026-02-01",
        gears: "6",
      })
    ).toEqual(["CLA", "quidem", ["SUV"], new Date("2026-01-01"), new Date("2026-02-01"), 6]);
  });

  it("accepts tags comma separated and repeated", () => {
    expect(parseFilters({ tags: "SUV, Coupe" })[2]).toEqual(["SUV", "Coupe"]);
    expect(parseFilters({ tags: ["SUV", "Coupe,Sedan"] })[2]).toEqual(["SUV", "Coupe", "Sedan"]);
  });

  it.each([
    [{ gears: "abc" }, "gears must be an integer"],
    [{ gears: "6.5" }, "gears must be an integer"],
    [{ startDate: "nope" }, "startDate must be a valid date"],
    [{ endDate: "2026-13-45" }, "endDate must be a valid date"],
  ])("rejects %p", (query, message) => {
    expect(() => parseFilters(query)).toThrow(message);
  });
});

describe("GET /api/orders/search", () => {
  const mockQuery = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (getDBConnection as jest.Mock).mockReturnValue({ query: mockQuery });
  });

  it("passes the parsed filters to the fixed query", async () => {
    const users = [{ user_id: 2, name: "Jane Smith", email: "jane.smith@example.com" }];
    mockQuery.mockResolvedValueOnce({ rows: users });
    const { req, res } = mockApi({ query: { model: "CLA", gears: "6" } });

    await handler(req, res);

    expect(mockQuery).toHaveBeenCalledWith(SEARCH_QUERY, ["CLA", null, null, null, null, 6]);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(users);
  });

  it("returns 400 without querying when a filter is invalid", async () => {
    const { req, res } = mockApi({ query: { gears: "abc" } });

    await handler(req, res);

    expect(mockQuery).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });
});
