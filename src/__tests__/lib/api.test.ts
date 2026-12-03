/** @jest-environment node */
import { apiHandler, badRequest } from "@/lib/api";
import { METHOD } from "@/types/api";
import { mockApi } from "@/test-utils/api";

describe("apiHandler", () => {
  beforeEach(() => jest.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());

  it("rejects other methods with 405 and an Allow header", async () => {
    const inner = jest.fn();
    const { req, res } = mockApi({ method: "DELETE" });

    await apiHandler(METHOD.GET, inner)(req, res);

    expect(inner).not.toHaveBeenCalled();
    expect(res.setHeader).toHaveBeenCalledWith("Allow", "GET");
    expect(res.status).toHaveBeenCalledWith(405);
  });

  it("maps a CustomError to its own status", async () => {
    const { req, res } = mockApi();

    await apiHandler(METHOD.GET, async () => {
      throw badRequest("bad input");
    })(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "bad input" });
  });

  it("hides unexpected errors behind a 500", async () => {
    const { req, res } = mockApi();

    await apiHandler(METHOD.GET, async () => {
      throw new Error("db down");
    })(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Internal Server Error" });
    expect(console.error).toHaveBeenCalled();
  });
});
