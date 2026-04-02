/**
 * Tests for the final product Zod schema.
 */
import { productSchema } from "../src/schemas/productSchema";

describe("productSchema", () => {
  it("rejects an invalid product payload", () => {
    const result = productSchema.safeParse({
      title: "A Book",
      price: "not-a-number",
      currency: "GBP",
      availability: null,
      description: null,
      category: null,
      rating: null,
      ratingText: null,
      image: null,
      productPageUrl: "not-a-url",
      upc: null,
      productType: null,
      tax: null,
      priceExclTax: null,
      priceInclTax: null,
      reviewsCount: null,
      stockCount: null,
      scrapedAt: "not-a-date"
    });

    expect(result.success).toBe(false);
  });
});
