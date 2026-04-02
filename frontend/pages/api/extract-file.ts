/**
 * Next.js API route that proxies file uploads to the backend extraction service.
 */
import axios from "axios";
import type { NextApiRequest, NextApiResponse } from "next";

const backendUrl = process.env.BACKEND_URL ?? process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:4000";

export const config = {
  api: {
    bodyParser: false
  }
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ message: "Method not allowed." });
    return;
  }

  try {
    const headers: Record<string, string> = {};

    if (typeof req.headers["content-type"] === "string") {
      headers["content-type"] = req.headers["content-type"];
    }

    if (typeof req.headers["content-length"] === "string") {
      headers["content-length"] = req.headers["content-length"];
    }

    const response = await axios.post(`${backendUrl}/api/extract-file`, req, {
      headers,
      maxBodyLength: Infinity,
      maxContentLength: Infinity
    });

    res.status(200).json(response.data);
  } catch (error) {
    if (axios.isAxiosError(error)) {
      res.status(error.response?.status ?? 500).json(error.response?.data ?? { message: error.message });
      return;
    }

    res.status(500).json({ message: "Unexpected proxy error." });
  }
}
