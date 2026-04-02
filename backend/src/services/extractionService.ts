/**
 * End-to-end extraction service for URL scraping and uploaded HTML content.
 */
import * as cheerio from "cheerio";
import path from "path";
import { env } from "../config/env";
import {
  AiExtractedProduct,
  ExtractionRecord,
  ExtractionResponse
} from "../schemas/productSchema";
import { createHistoryStore, HistoryStore } from "../storage/historyStore";
import { parseAlibabaProduct } from "./alibabaParser";
import { cleanHtml } from "./htmlCleaner";
import { createAiExtractor } from "./aiExtractor";
import { parseBooksToScrapeProduct } from "./booksToScrapeParser";
import { mergeProducts, validateMergedProduct } from "./mergeProduct";
import { scrapeProductPage, ScrapeResult } from "./playwrightScraper";
import {
  buildUploadedFileUrl,
  getParserKindForFileName,
  getParserKindForUrl,
  getSupportedUrlMessage,
  isSupportedProductUrl,
  ParserKind
} from "./siteSupport";

type ScraperSource = "playwright" | "file-upload";

export interface ExtractionServiceDeps {
  scrape?: (url: string) => Promise<ScrapeResult>;
  aiExtractor?: ReturnType<typeof createAiExtractor>;
  historyStore?: HistoryStore;
}

export interface ExtractFileInput {
  fileName: string;
  html: string;
}

export interface ExtractionService {
  extractUrl(url: string): Promise<ExtractionResponse>;
  extractFile(input: ExtractFileInput): Promise<ExtractionResponse>;
  getHistory(): Promise<ExtractionRecord[]>;
  getStorageMode(): "postgres" | "file";
}

interface ExtractHtmlInput {
  html: string;
  requestUrl: string;
  fallbackProductUrl: string;
  scraper: ScraperSource;
  parserKind: ParserKind;
  rawHtml?: string;
  inputLabel?: string;
}

function assertSupportedUrl(url: string): void {
  if (!isSupportedProductUrl(url)) {
    throw new Error(getSupportedUrlMessage());
  }
}

function buildRecordId(): string {
  return `${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function deriveProductPageUrl(html: string, fallbackUrl: string): string {
  const $ = cheerio.load(html);
  const candidate =
    $('link[rel="canonical"]').attr("href") ||
    $('meta[property="og:url"]').attr("content") ||
    $('meta[name="og:url"]').attr("content") ||
    $('meta[name="twitter:url"]').attr("content") ||
    null;

  if (!candidate) {
    return fallbackUrl;
  }

  try {
    return new URL(candidate, fallbackUrl).toString();
  } catch {
    return fallbackUrl;
  }
}

export function createExtractionService(deps: ExtractionServiceDeps = {}): ExtractionService {
  const scrape = deps.scrape ?? scrapeProductPage;
  const aiExtractor = deps.aiExtractor ?? createAiExtractor();
  const historyStore = deps.historyStore ?? createHistoryStore();

  async function extractHtmlInput(input: ExtractHtmlInput): Promise<ExtractionResponse> {
    const scrapedAt = new Date().toISOString();
    const cleaned = cleanHtml(input.html);
    const productPageUrl = deriveProductPageUrl(input.html, input.fallbackProductUrl);
    const parserKind = input.parserKind === "alibaba" ? "alibaba" : getParserKindForUrl(productPageUrl);
    const domProduct =
      parserKind === "alibaba"
        ? parseAlibabaProduct(input.html, productPageUrl, scrapedAt)
        : parseBooksToScrapeProduct(input.html, productPageUrl, scrapedAt);

    let aiResult:
      | {
          product: AiExtractedProduct;
          model: string;
          rawResponse: string;
        }
      | undefined;
    let merged = mergeProducts(domProduct, undefined, productPageUrl, scrapedAt);

    try {
      aiResult = await aiExtractor.extract({
        html: cleaned.aiInput,
        productPageUrl,
        scrapedAt,
        inputSource: input.scraper === "file-upload" ? "file-upload" : "url-scrape",
        inputLabel: input.inputLabel
      });
      merged = mergeProducts(domProduct, aiResult.product, productPageUrl, scrapedAt);
    } catch (error) {
      const parserOnly = validateMergedProduct(merged);
      if (!parserOnly.success) {
        throw new Error(
          `Invalid extraction result. ${error instanceof Error ? error.message : "Unknown Ollama error"}`
        );
      }
    }

    let validated = validateMergedProduct(merged);

    if (!validated.success) {
      aiResult = await aiExtractor.extract({
        html: cleaned.aiInput,
        productPageUrl,
        scrapedAt,
        feedback: validated.error.message,
        inputSource: input.scraper === "file-upload" ? "file-upload" : "url-scrape",
        inputLabel: input.inputLabel
      });
      merged = mergeProducts(domProduct, aiResult.product, productPageUrl, scrapedAt);
      validated = validateMergedProduct(merged);
    }

    if (!validated.success) {
      throw new Error(`Invalid extraction result. Final product validation failed: ${validated.error.message}`);
    }

    const product = validated.data;
    const response: ExtractionResponse = {
      status: "success",
      product
    };

    const record: ExtractionRecord = {
      id: buildRecordId(),
      requestUrl: input.requestUrl,
      finalUrl: productPageUrl,
      product,
      confidence: merged.confidence,
      source: {
        scraper: input.scraper,
        ai: aiResult ? `ollama-${aiResult.model}` : "ollama-unavailable"
      },
      rawHtml: env.NODE_ENV === "production" ? undefined : input.rawHtml,
      createdAt: scrapedAt
    };

    await historyStore.saveExtraction(record, {
      status: "success",
      message:
        input.scraper === "file-upload"
          ? "File upload extraction completed successfully."
          : "Extraction completed successfully."
    });

    return response;
  }

  return {
    async extractUrl(url: string): Promise<ExtractionResponse> {
      assertSupportedUrl(url);

      const scraped = await scrape(url);

      return extractHtmlInput({
        html: scraped.html,
        requestUrl: url,
        fallbackProductUrl: scraped.finalUrl,
        scraper: "playwright",
        parserKind: getParserKindForUrl(scraped.finalUrl),
        rawHtml: scraped.html
      });
    },

    async extractFile(input: ExtractFileInput): Promise<ExtractionResponse> {
      if (!input.html.trim()) {
        throw new Error("Invalid file upload. The uploaded file is empty.");
      }

      const parserKind = getParserKindForFileName(input.fileName);
      const uploadUrl = buildUploadedFileUrl(path.basename(input.fileName), parserKind);

      return extractHtmlInput({
        html: input.html,
        requestUrl: uploadUrl,
        fallbackProductUrl: uploadUrl,
        scraper: "file-upload",
        parserKind,
        rawHtml: input.html,
        inputLabel: input.fileName
      });
    },

    async getHistory() {
      return historyStore.getHistory();
    },

    getStorageMode() {
      return historyStore.getMode();
    }
  };
}
