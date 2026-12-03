import { OrderStatus } from "@/lib/orderStatus";

// Shape returned by GET /api/orders. Dates arrive as ISO strings once serialized to JSON.
export interface Order {
  order_id: number;
  user_name: string;
  model: string;
  tags: string[];
  order_date: string;
  status: OrderStatus;
  status_date: string;
}
