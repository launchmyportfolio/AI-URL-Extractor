/**
 * Zod schemas and shared types for books.toscrape product extraction.
 */
import { z } from "zod";

const nullableString = z.string().min(1).nullable();
const nullableNumber = z.number().finite().nullable();

export const productSchema = z.object({
  title: nullableString,
  price: nullableNumber,
  currency: nullableString,
  availability: nullableString,
  description: nullableString,
  category: nullableString,
  rating: nullableNumber,
  ratingText: nullableString,
  image: nullableString,
  productPageUrl: z.string().url(),
  upc: nullableString,
  productType: nullableString,
  tax: nullableString,
  priceExclTax: nullableNumber,
  priceInclTax: nullableNumber,
  reviewsCount: z.number().int().nonnegative().nullable(),
  stockCount: z.number().int().nonnegative().nullable(),
  scrapedAt: z.string().datetime()
});

export const aiExtractedProductSchema = z.object({
  title: nullableString,
  price: nullableNumber,
  currency: nullableString,
  availability: nullableString,
  description: nullableString,
  category: nullableString,
  rating: nullableNumber,
  ratingText: nullableString,
  image: nullableString,
  productPageUrl: z.string().url().nullable(),
  upc: nullableString,
  productType: nullableString,
  tax: nullableString,
  priceExclTax: nullableNumber,
  priceInclTax: nullableNumber,
  reviewsCount: z.number().int().nonnegative().nullable(),
  stockCount: z.number().int().nonnegative().nullable(),
  scrapedAt: z.string().datetime().nullable()
});

export const confidenceSchema = z.object({
  title: z.number(),
  price: z.number(),
  currency: z.number(),
  availability: z.number(),
  description: z.number(),
  category: z.number(),
  rating: z.number(),
  ratingText: z.number(),
  image: z.number(),
  productPageUrl: z.number(),
  upc: z.number(),
  productType: z.number(),
  tax: z.number(),
  priceExclTax: z.number(),
  priceInclTax: z.number(),
  reviewsCount: z.number(),
  stockCount: z.number(),
  scrapedAt: z.number()
});

export const sourceSchema = z.object({
  scraper: z.enum(["playwright", "file-upload"]),
  ai: z.string()
});

export const extractionResponseSchema = z.object({
  status: z.literal("success"),
  product: productSchema
});

export const extractionRecordSchema = z.object({
  id: z.string(),
  requestUrl: z.string().url(),
  finalUrl: z.string().url(),
  product: productSchema,
  confidence: confidenceSchema,
  source: sourceSchema,
  rawHtml: z.string().optional(),
  createdAt: z.string().datetime()
});

export type Product = z.infer<typeof productSchema>;
export type AiExtractedProduct = z.infer<typeof aiExtractedProductSchema>;
export type ConfidenceScores = z.infer<typeof confidenceSchema>;
export type ExtractionResponse = z.infer<typeof extractionResponseSchema>;
export type ExtractionRecord = z.infer<typeof extractionRecordSchema>;

export const productFieldNames = Object.keys(productSchema.shape) as Array<keyof Product>;
