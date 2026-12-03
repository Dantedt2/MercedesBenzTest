import { NextApiRequest, NextApiResponse } from "next";

// Minimal req/res doubles for API route handlers
export const mockApi = (req: Partial<NextApiRequest> = {}) => {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    setHeader: jest.fn(),
  };
  return {
    req: { method: "GET", query: {}, url: "/test", ...req } as NextApiRequest,
    res: res as unknown as NextApiResponse & typeof res,
  };
};
