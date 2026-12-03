/** @jest-environment node */
import axios from "axios";
import handler, { ALBUMS_URL, parseBody } from "@/pages/api/products";
import { withTransaction } from "@/database/database";
import { mockApi } from "@/test-utils/api";

const mockQuery = jest.fn();

jest.mock("axios");
jest.mock("@/database/database", () => ({
  withTransaction: jest.fn((fn) => fn({ query: mockQuery })),
}));

const mockedAxios = axios as jest.Mocked<typeof axios>;

const VALID = { model: "EQS", description: "quidem molestiae enim", year: "2024", gears: "1", tags: ["SUV", "Electric"] };

const post = (body: unknown) => mockApi({ method: "POST", body });

describe("parseBody", () => {
  it("trims, converts numbers and removes duplicate tags", () => {
    expect(parseBody({ ...VALID, model: " EQS ", tags: ["SUV", " SUV ", ""] })).toEqual({
      model: "EQS",
      description: "quidem molestiae enim",
      year: 2024,
      gears: 1,
      tags: ["SUV"],
    });
  });

  it.each([
    [{ ...VALID, model: " " }, "model is required"],
    [{ ...VALID, description: undefined }, "description is required"],
    [{ ...VALID, gears: "abc" }, "year and gears must be integers"],
    [{ ...VALID, gears: "0" }, "year and gears must be integers"],
    [{ ...VALID, tags: [1] }, "tags must be strings"],
    [undefined, "model is required"],
  ])("rejects %p", (body, message) => {
    expect(() => parseBody(body as Record<string, unknown>)).toThrow(message);
  });
});

describe("POST /api/products", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockQuery.mockReset();
    mockedAxios.get.mockResolvedValue({ data: [{ title: "quidem molestiae enim" }, { title: "omnis laborum odio" }] });
  });

  it("returns 400 when the description is not an album title", async () => {
    const { req, res } = post({ ...VALID, description: "unknown album" });

    await handler(req, res);

    expect(mockedAxios.get).toHaveBeenCalledWith(ALBUMS_URL);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "description does not match any album title" });
    expect(withTransaction).not.toHaveBeenCalled();
  });

  it("matches the title ignoring case", async () => {
    mockQuery.mockResolvedValue({ rows: [{ product_id: 28, tag_id: 1 }] });
    const { req, res } = post({ ...VALID, description: "QUIDEM Molestiae Enim", tags: [] });

    await handler(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
  });

  it("creates the product, reuses existing tags and creates new ones", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [{ product_id: 28 }] }) // INSERT product
      .mockResolvedValueOnce({ rows: [{ tag_id: 1 }] }) // SUV exists
      .mockResolvedValueOnce({ rows: [] }) // link SUV
      .mockResolvedValueOnce({ rows: [] }) // Electric not found
      .mockResolvedValueOnce({ rows: [{ tag_id: 7 }] }) // INSERT Electric
      .mockResolvedValueOnce({ rows: [] }); // link Electric
    const { req, res } = post(VALID);

    await handler(req, res);

    const sqls = mockQuery.mock.calls.map(([sql]) => sql);
    expect(sqls.filter((sql) => sql.startsWith("INSERT INTO tags"))).toHaveLength(1);
    expect(mockQuery).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO products_tags"), [28, 1]);
    expect(mockQuery).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO products_tags"), [28, 7]);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ product_id: 28, tags: ["SUV", "Electric"] }));
  });

  it("returns 500 when the albums service is down", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    mockedAxios.get.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    const { req, res } = post(VALID);

    await handler(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
  });
});
