// Shared by the API (to validate transitions) and the UI (to enable the Next Step button)
export const ORDER_STATUSES = ["Pending", "Shipped", "Delivered", "Cancelled"] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  Pending: "Shipped",
  Shipped: "Delivered",
};

export const isOrderStatus = (value: unknown): value is OrderStatus =>
  ORDER_STATUSES.includes(value as OrderStatus);

// undefined means the status is final (Delivered, Cancelled)
export const getNextStatus = (status: OrderStatus): OrderStatus | undefined =>
  NEXT_STATUS[status];
