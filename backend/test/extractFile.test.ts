/**
 * Tests for the file-upload extraction endpoint.
 */
import path from "path";
import request from "supertest";
import { createApp } from "../src/app";
import { createExtractionService } from "../src/services/extractionService";
import { AiExtractedProduct, ExtractionRecord } from "../src/schemas/productSchema";

function createEmptyAiProduct(): AiExtractedProduct {
  return {
    title: null,
    price: null,
    currency: null,
    availability: null,
    description: null,
    category: null,
    rating: null,
    ratingText: null,
    image: null,
    productPageUrl: null,
    upc: null,
    productType: null,
    tax: null,
    priceExclTax: null,
    priceInclTax: null,
    reviewsCount: null,
    stockCount: null,
    scrapedAt: null
  };
}

describe("POST /api/extract-file", () => {
  it("extracts title and price from an uploaded HTML fixture", async () => {
    const savedRecords: ExtractionRecord[] = [];
    const emptyAiProduct = createEmptyAiProduct();
    const service = createExtractionService({
      aiExtractor: {
        extract: jest.fn().mockResolvedValue({
          product: emptyAiProduct,
          model: "qwen2.5",
          rawResponse: JSON.stringify(emptyAiProduct)
        })
      } as never,
      historyStore: {
        async saveExtraction(record) {
          savedRecords.push(record);
        },
        async getHistory() {
          return savedRecords;
        },
        getMode() {
          return "file" as const;
        }
      }
    });

    const app = createApp(service);
    const response = await request(app)
      .post("/api/extract-file")
      .attach("file", path.join(__dirname, "fixtures/books-product.html"));

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("success");
    expect(response.body.product.title).toBe("A Light in the Attic");
    expect(response.body.product.price).toBe(51.77);
    expect(response.body.confidence).toBeUndefined();
    expect(response.body.source).toBeUndefined();
    expect(savedRecords).toHaveLength(1);
  });

  it("rejects unsupported file extensions", async () => {
    const service = createExtractionService({
      aiExtractor: {
        extract: jest.fn()
      } as never
    });

    const app = createApp(service);
    const response = await request(app)
      .post("/api/extract-file")
      .attach("file", Buffer.from("<html></html>", "utf8"), "sample.json");

    expect(response.status).toBe(400);
    expect(response.body.message).toContain("Only .html and .txt files are allowed");
  });

  it("uses the Alibaba parser when the uploaded filename contains alibaba", async () => {
    const emptyAiProduct = createEmptyAiProduct();
    const service = createExtractionService({
      aiExtractor: {
        extract: jest.fn().mockResolvedValue({
          product: emptyAiProduct,
          model: "qwen2.5",
          rawResponse: JSON.stringify(emptyAiProduct)
        })
      } as never,
      historyStore: {
        async saveExtraction() {
          return;
        },
        async getHistory() {
          return [];
        },
        getMode() {
          return "file" as const;
        }
      }
    });

    const app = createApp(service);
    const response = await request(app)
      .post("/api/extract-file")
      .attach("file", path.join(__dirname, "fixtures/alibaba-product.html"), "alibaba-demo.html");

    expect(response.status).toBe(200);
    expect(response.body.product.title).toBe("Industrial Wireless Barcode Scanner");
    expect(response.body.product.currency).toBe("USD");
    expect(response.body.product.productPageUrl).toContain("alibaba.com");
  });
});
