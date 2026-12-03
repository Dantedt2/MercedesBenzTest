import { NextApiRequest, NextApiResponse } from "next";
import CustomError, { METHOD, RESPONSE_CODES } from "@/types/api";

type Handler = (req: NextApiRequest, res: NextApiResponse) => Promise<void>;

export const badRequest = (message: string) =>
  new CustomError(RESPONSE_CODES.BAD_REQUEST, message);

// Shared envelope for every route: method check (405), CustomError -> its own status, anything else -> logged 500
export const apiHandler =
  (method: METHOD, handler: Handler) =>
  async (req: NextApiRequest, res: NextApiResponse) => {
    if (req.method !== method) {
      res.setHeader("Allow", method);
      return res
        .status(RESPONSE_CODES.METHOD_NOT_ALLOWED)
        .json({ error: "Method Not Allowed" });
    }
    try {
      await handler(req, res);
    } catch (error) {
      if (error instanceof CustomError) {
        return res.status(error.code).json({ error: error.message });
      }
      console.error(`${method} ${req.url} failed:`, error);
      return res
        .status(RESPONSE_CODES.INTERNAL_SERVER_ERROR)
        .json({ error: "Internal Server Error" });
    }
  };
