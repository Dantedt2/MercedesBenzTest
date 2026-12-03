/** @jest-environment node */
const mockQuery = jest.fn();
const mockRelease = jest.fn();

jest.mock("pg", () => ({
  Pool: jest.fn(() => ({
    connect: jest.fn().mockResolvedValue({ query: mockQuery, release: mockRelease }),
  })),
}));

import { withTransaction } from "@/database/database";

describe("withTransaction", () => {
  beforeEach(() => {
    mockQuery.mockReset().mockResolvedValue({ rows: [] });
    mockRelease.mockReset();
  });

  it("commits and returns the callback result", async () => {
    const result = await withTransaction(async () => 42);

    expect(result).toBe(42);
    expect(mockQuery.mock.calls.map(([sql]) => sql)).toEqual(["BEGIN", "COMMIT"]);
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  it("rolls back, releases the client and rethrows on error", async () => {
    const failure = new Error("insert failed");

    await expect(
      withTransaction(async () => {
        throw failure;
      })
    ).rejects.toBe(failure);

    expect(mockQuery.mock.calls.map(([sql]) => sql)).toEqual(["BEGIN", "ROLLBACK"]);
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });
});
