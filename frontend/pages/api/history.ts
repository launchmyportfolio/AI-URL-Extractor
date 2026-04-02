/**
 * Next.js API route that proxies extraction history requests to the backend service.
 */
import axios from "axios";
import type { NextApiRequest, NextApiResponse } from "next";

const backendUrl = process.env.BACKEND_URL ?? process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:4000";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.status(405).json({ message: "Method not allowed." });
    return;
  }

  try {
    const response = await axios.get(`${backendUrl}/api/history`);
    res.status(200).json(response.data);
  } catch (error) {
    if (axios.isAxiosError(error)) {
      res.status(error.response?.status ?? 500).json(error.response?.data ?? { message: error.message });
      return;
    }

    res.status(500).json({ message: "Unexpected proxy error." });
  }
}
