import { getNextStatus, isOrderStatus } from "@/lib/orderStatus";

describe("orderStatus", () => {
  it.each([
    ["Pending", "Shipped"],
    ["Shipped", "Delivered"],
    ["Delivered", undefined],
    ["Cancelled", undefined],
  ] as const)("next status of %s is %s", (from, expected) => {
    expect(getNextStatus(from)).toBe(expected);
  });

  it("recognises only known statuses", () => {
    expect(isOrderStatus("Pending")).toBe(true);
    expect(isOrderStatus("pending")).toBe(false);
    expect(isOrderStatus("Lost")).toBe(false);
    expect(isOrderStatus(undefined)).toBe(false);
  });
});
