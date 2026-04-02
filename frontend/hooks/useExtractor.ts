/**
 * Client-side API hooks for extraction and history interactions.
 */
import axios from "axios";
import { useEffect, useState } from "react";

export interface Product {
  title: string | null;
  price: number | null;
  currency: string | null;
  availability: string | null;
  description: string | null;
  category: string | null;
  rating: number | null;
  ratingText: string | null;
  image: string | null;
  productPageUrl: string;
  upc: string | null;
  productType: string | null;
  tax: string | null;
  priceExclTax: number | null;
  priceInclTax: number | null;
  reviewsCount: number | null;
  stockCount: number | null;
  scrapedAt: string;
}

export type ConfidenceScores = Record<keyof Product, number>;

export interface ExtractionResponse {
  status: "success";
  product: Product;
}

export interface HistoryItem {
  id: string;
  requestUrl: string;
  finalUrl: string;
  product: Product;
  confidence: ConfidenceScores;
  source: {
    scraper: "playwright" | "file-upload";
    ai: string;
  };
  createdAt: string;
  rawHtml?: string;
}

export function useExtractor() {
  const [data, setData] = useState<ExtractionResponse | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refreshHistory() {
    setHistoryLoading(true);

    try {
      const response = await axios.get<{ status: "success"; items: HistoryItem[] }>("/api/history");
      setHistory(response.data.items);
    } catch {
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  }

  async function extract(url: string) {
    setLoading(true);
    setError(null);

    try {
      const response = await axios.post<ExtractionResponse>("/api/extract", { url });
      setData(response.data);
      await refreshHistory();
      return response.data;
    } catch (requestError) {
      const message = axios.isAxiosError(requestError)
        ? requestError.response?.data?.message ?? requestError.message
        : "Unexpected dashboard request error.";
      setError(message);
      throw requestError;
    } finally {
      setLoading(false);
    }
  }

  async function extractFile(file: File) {
    setLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await axios.post<ExtractionResponse>("/api/extract-file", formData);
      setData(response.data);
      await refreshHistory();
      return response.data;
    } catch (requestError) {
      const message = axios.isAxiosError(requestError)
        ? requestError.response?.data?.message ?? requestError.message
        : "Unexpected dashboard request error.";
      setError(message);
      throw requestError;
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshHistory();
  }, []);

  return {
    data,
    history,
    loading,
    historyLoading,
    error,
    extract,
    extractFile,
    refreshHistory
  };
}
