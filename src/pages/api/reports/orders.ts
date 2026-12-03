import { getDBConnection } from "@/database/database";
import { CURRENT_STATUS_SQL } from "@/database/queries";
import { apiHandler } from "@/lib/api";
import { METHOD, RESPONSE_CODES } from "@/types/api";

// 12 full calendar months including the current one
export const REPORT_QUERY = `
  SELECT p.product_id,
         p.model,
         EXTRACT(YEAR  FROM o.order_date)::int AS year,
         EXTRACT(MONTH FROM o.order_date)::int AS month,
         s.state_name AS status,
         COUNT(*)::int AS total
  FROM orders o
  JOIN products p ON p.product_id = o.product_id
  JOIN (${CURRENT_STATUS_SQL}) cs ON cs.order_id = o.order_id
  JOIN states s ON s.state_id = cs.state_id
  WHERE o.order_date >= date_trunc('month', NOW()) - INTERVAL '11 months'
  -- Positional: products also has a "year" column, which GROUP BY would pick over the alias
  GROUP BY 1, 2, 3, 4, 5
  ORDER BY 1, 3, 4, 5
`;

export default apiHandler(METHOD.GET, async (_req, res) => {
  const { rows } = await getDBConnection().query(REPORT_QUERY);
  res.status(RESPONSE_CODES.OK).json(rows);
});
