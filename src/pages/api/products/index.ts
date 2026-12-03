import axios from "axios";
import { withTransaction } from "@/database/database";
import { apiHandler, badRequest } from "@/lib/api";
import { METHOD, RESPONSE_CODES } from "@/types/api";

export const ALBUMS_URL = "https://jsonplaceholder.typicode.com/albums";

// Trust boundary: the body comes from the client, validate everything
export const parseBody = (body: Record<string, unknown> | undefined) => {
  const { model, description, year, gears, tags = [] } = body ?? {};
  if (typeof model !== "string" || !model.trim()) throw badRequest("model is required");
  if (typeof description !== "string" || !description.trim()) throw badRequest("description is required");
  const parsedYear = Number(year);
  const parsedGears = Number(gears);
  if (!Number.isInteger(parsedYear) || !Number.isInteger(parsedGears) || parsedGears <= 0) {
    throw badRequest("year and gears must be integers");
  }
  if (!Array.isArray(tags) || !tags.every((tag): tag is string => typeof tag === "string")) {
    throw badRequest("tags must be strings");
  }
  return {
    model: model.trim(),
    description: description.trim(),
    year: parsedYear,
    gears: parsedGears,
    tags: [...new Set(tags.map((tag) => tag.trim()).filter(Boolean))],
  };
};

const matchesAlbumTitle = async (description: string) => {
  const { data } = await axios.get<{ title: string }[]>(ALBUMS_URL);
  return data.some((album) => album.title.toLowerCase() === description.toLowerCase());
};

export default apiHandler(METHOD.POST, async (req, res) => {
  const product = parseBody(req.body);
  if (!(await matchesAlbumTitle(product.description))) {
    throw badRequest("description does not match any album title");
  }

  const productId = await withTransaction(async (client) => {
    const { rows } = await client.query(
      "INSERT INTO products (model, description, year, gears) VALUES ($1, $2, $3, $4) RETURNING product_id",
      [product.model, product.description, product.year, product.gears]
    );
    const id = rows[0].product_id;

    // tags.name has no UNIQUE constraint, so ON CONFLICT is not available: look up first
    for (const name of product.tags) {
      const found = await client.query("SELECT tag_id FROM tags WHERE name = $1", [name]);
      const tagId =
        found.rows[0]?.tag_id ??
        (await client.query("INSERT INTO tags (name) VALUES ($1) RETURNING tag_id", [name])).rows[0].tag_id;
      await client.query(
        "INSERT INTO products_tags (product_id, tag_id) VALUES ($1, $2)",
        [id, tagId]
      );
    }
    return id;
  });

  res.status(RESPONSE_CODES.CREATED).json({ product_id: productId, ...product });
});
