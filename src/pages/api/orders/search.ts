import { NextApiRequest } from "next";
import { getDBConnection } from "@/database/database";
import { apiHandler, badRequest } from "@/lib/api";
import { METHOD, RESPONSE_CODES } from "@/types/api";

// Fixed query: each filter is skipped when its parameter is NULL. All filters apply to the same order.
export const SEARCH_QUERY = `
  SELECT DISTINCT u.user_id, u.name, u.email
  FROM users u
  JOIN orders o   ON o.user_id = u.user_id
  JOIN products p ON p.product_id = o.product_id
  WHERE ($1::text      IS NULL OR p.model = $1)
    AND ($2::text      IS NULL OR p.description ILIKE '%' || $2 || '%')
    AND ($3::text[]    IS NULL OR EXISTS (
          SELECT 1 FROM products_tags pt
          JOIN tags t ON t.tag_id = pt.tag_id
          WHERE pt.product_id = p.product_id AND t.name = ANY($3)))
    AND ($4::timestamp IS NULL OR o.order_date >= $4)
    AND ($5::timestamp IS NULL OR o.order_date <  $5)
    AND ($6::int       IS NULL OR p.gears = $6)
  ORDER BY u.user_id
`;

type QueryValue = string | string[] | undefined;

const single = (value: QueryValue) =>
  (Array.isArray(value) ? value[0] : value)?.trim() || null;

const parseDate = (value: QueryValue, name: string) => {
  const raw = single(value);
  if (!raw) return null;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) throw badRequest(`${name} must be a valid date`);
  return date;
};

// Accepts both ?tags=SUV,Coupe and ?tags=SUV&tags=Coupe
const parseTags = (value: QueryValue) => {
  const tags = [value]
    .flat()
    .filter((tag): tag is string => !!tag)
    .flatMap((tag) => tag.split(","))
    .map((tag) => tag.trim())
    .filter(Boolean);
  return tags.length ? tags : null;
};

const parseGears = (value: QueryValue) => {
  const raw = single(value);
  if (!raw) return null;
  const gears = Number(raw);
  if (!Number.isInteger(gears)) throw badRequest("gears must be an integer");
  return gears;
};

export const parseFilters = (query: NextApiRequest["query"]) => [
  single(query.model),
  single(query.description),
  parseTags(query.tags),
  parseDate(query.startDate, "startDate"),
  parseDate(query.endDate, "endDate"),
  parseGears(query.gears),
];

export default apiHandler(METHOD.GET, async (req, res) => {
  const { rows } = await getDBConnection().query(SEARCH_QUERY, parseFilters(req.query));
  res.status(RESPONSE_CODES.OK).json(rows);
});
