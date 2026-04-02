/**
 * API routes for extraction, health checks, and extraction history.
 */
import { Router } from "express";
import { z } from "zod";
import { env, isQueueConfigured } from "../config/env";
import { ExtractionResponse } from "../schemas/productSchema";
import { getSupportedUrlMessage, isSupportedProductUrl } from "../services/siteSupport";

const requestSchema = z.object({
  url: z
    .string()
    .url()
    .refine((value) => isSupportedProductUrl(value), {
      message: getSupportedUrlMessage()
    })
});

export interface ExtractRouterDeps {
  submitExtraction: (url: string) => Promise<ExtractionResponse>;
  getHistory: () => Promise<unknown>;
  getStorageMode: () => "postgres" | "file";
}

export function createExtractRouter(deps: ExtractRouterDeps): Router {
  const router = Router();

  router.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "Ecommerce-AI-Scraper-Ollama",
      queueMode: isQueueConfigured() ? "bullmq" : "direct",
      storageMode: deps.getStorageMode(),
      ollamaUrl: env.OLLAMA_URL,
      models: [env.OLLAMA_PRIMARY_MODEL, env.OLLAMA_FALLBACK_MODEL]
    });
  });

  router.get("/api/history", async (_req, res, next) => {
    try {
      const history = await deps.getHistory();
      res.json({
        status: "success",
        items: history
      });
    } catch (error) {
      next(error);
    }
  });

  router.post("/api/extract", async (req, res, next) => {
    try {
      const { url } = requestSchema.parse(req.body);
      const result = await deps.submitExtraction(url);
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
