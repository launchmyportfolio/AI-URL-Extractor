/**
 * Merge strategy and validation helpers for combining DOM and AI extraction results.
 */
import {
  AiExtractedProduct,
  ConfidenceScores,
  Product,
  productFieldNames,
  productSchema
} from "../schemas/productSchema";

export interface MergedProductResult {
  product: Product;
  confidence: ConfidenceScores;
}

function hasValue(value: unknown): boolean {
  return value !== null && value !== undefined && value !== "";
}

export function mergeProducts(
  domProduct: AiExtractedProduct,
  aiProduct: AiExtractedProduct | undefined,
  productPageUrl: string,
  scrapedAt: string
): MergedProductResult {
  const merged: Record<string, unknown> = {};
  const confidence: Record<string, number> = {};

  for (const field of productFieldNames) {
    if (field === "productPageUrl") {
      merged[field] = productPageUrl;
      confidence[field] = 0.95;
      continue;
    }

    if (field === "scrapedAt") {
      merged[field] = scrapedAt;
      confidence[field] = 0.95;
      continue;
    }

    const domValue = domProduct[field];
    const aiValue = aiProduct?.[field] ?? null;

    if (hasValue(domValue)) {
      merged[field] = domValue;
      confidence[field] = 0.95;
    } else if (hasValue(aiValue)) {
      merged[field] = aiValue;
      confidence[field] = 0.7;
    } else {
      merged[field] = null;
      confidence[field] = 0;
    }
  }

  return {
    product: merged as Product,
    confidence: confidence as ConfidenceScores
  };
}

export function validateMergedProduct(result: MergedProductResult) {
  return productSchema.safeParse(result.product);
}
