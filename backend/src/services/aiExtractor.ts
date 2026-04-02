/**
 * Ollama-backed fallback extractor that enforces strict JSON output and retries invalid responses.
 */
import { env } from "../config/env";
import { ZodError } from "zod";
import {
  AiExtractedProduct,
  aiExtractedProductSchema
} from "../schemas/productSchema";
import {
  buildProductExtractionPrompt,
  buildRetryProductExtractionPrompt
} from "../prompts/productExtractionPrompt";
import { generateWithOllama } from "./ollamaClient";

export interface AiExtractionResult {
  product: AiExtractedProduct;
  model: string;
  rawResponse: string;
}

export interface AiExtractorDeps {
  generate?: (params: { model: string; prompt: string }) => Promise<string>;
}

function parseJsonResponse(responseText: string): unknown {
  const trimmed = responseText.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/, "");
  return JSON.parse(trimmed);
}

function normalizeAiError(error: unknown, isRetry = false): Error {
  if (error instanceof SyntaxError || error instanceof ZodError) {
    return new Error(isRetry ? "Invalid Ollama JSON response after retry." : "Invalid Ollama JSON response.");
  }

  if (error instanceof Error) {
    return error;
  }

  return new Error("Ollama extraction failed.");
}

export function createAiExtractor(deps: AiExtractorDeps = {}) {
  const generate = deps.generate ?? generateWithOllama;

  async function runPrompt(prompt: string, isRetry = false): Promise<AiExtractionResult> {
    let lastError: unknown;

    for (const model of [env.OLLAMA_PRIMARY_MODEL, env.OLLAMA_FALLBACK_MODEL]) {
      try {
        const rawResponse = await generate({ model, prompt });
        const parsed = parseJsonResponse(rawResponse);
        const product = aiExtractedProductSchema.parse(parsed);

        return {
          product,
          model,
          rawResponse
        };
      } catch (error) {
        lastError = error;
      }
    }

    throw normalizeAiError(lastError, isRetry);
  }

  return {
    async extract(params: {
      html: string;
      productPageUrl: string;
      scrapedAt: string;
      feedback?: string;
      inputSource?: "url-scrape" | "file-upload";
      inputLabel?: string;
    }): Promise<AiExtractionResult> {
      try {
        return await runPrompt(
          buildProductExtractionPrompt(params.html, params.productPageUrl, params.scrapedAt, {
            inputSource: params.inputSource,
            inputLabel: params.inputLabel
          })
        );
      } catch {
        return runPrompt(
          buildRetryProductExtractionPrompt(
            params.html,
            params.productPageUrl,
            params.scrapedAt,
            params.feedback ?? "The previous response was invalid JSON or did not match the required schema.",
            {
              inputSource: params.inputSource,
              inputLabel: params.inputLabel
            }
          ),
          true
        );
      }
    }
  };
}
