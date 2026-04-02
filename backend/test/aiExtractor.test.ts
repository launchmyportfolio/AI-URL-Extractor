/**
 * Tests for the Ollama AI extractor retry and JSON parsing flow.
 */
import { createAiExtractor } from "../src/services/aiExtractor";

describe("createAiExtractor", () => {
  it("handles invalid JSON output by recovering with the fallback model", async () => {
    const generate = jest
      .fn<Promise<string>, [{ model: string; prompt: string }]>()
      .mockResolvedValueOnce("not valid json")
      .mockResolvedValueOnce(
        JSON.stringify({
          title: "A Light in the Attic",
          price: 51.77,
          currency: "GBP",
          availability: "In stock",
          description: "It's hard to imagine a world without A Light in the Attic.",
          category: "Poetry",
          rating: 3,
          ratingText: "Three",
          image: "https://books.toscrape.com/media/cache/sample.jpg",
          productPageUrl: "https://books.toscrape.com/catalogue/a-light-in-the-attic_1000/index.html",
          upc: "a897fe39b1053632",
          productType: "Books",
          tax: "£3.00",
          priceExclTax: 48.77,
          priceInclTax: 51.77,
          reviewsCount: 0,
          stockCount: 22,
          scrapedAt: "2026-03-30T00:00:00.000Z"
        })
      );

    const extractor = createAiExtractor({ generate });
    const result = await extractor.extract({
      html: "<html></html>",
      productPageUrl: "https://books.toscrape.com/catalogue/a-light-in-the-attic_1000/index.html",
      scrapedAt: "2026-03-30T00:00:00.000Z"
    });

    expect(result.model).toBe("llama3");
    expect(result.product.title).toBe("A Light in the Attic");
    expect(generate).toHaveBeenCalledTimes(2);
  });
});
