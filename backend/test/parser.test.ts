/**
 * Tests for the books.toscrape deterministic parser.
 */
import fs from "fs/promises";
import path from "path";
import { parseAlibabaProduct } from "../src/services/alibabaParser";
import { parseBooksToScrapeProduct } from "../src/services/booksToScrapeParser";

describe("parseBooksToScrapeProduct", () => {
  it("extracts the expected title and price from saved sample HTML", async () => {
    const html = await fs.readFile(path.join(__dirname, "fixtures/books-product.html"), "utf8");
    const product = parseBooksToScrapeProduct(
      html,
      "https://books.toscrape.com/catalogue/a-light-in-the-attic_1000/index.html",
      "2026-03-30T00:00:00.000Z"
    );

    expect(product.title).toBe("A Light in the Attic");
    expect(product.price).toBe(51.77);
    expect(product.currency).toBe("GBP");
    expect(product.category).toBe("Poetry");
    expect(product.rating).toBe(3);
    expect(product.stockCount).toBe(22);
  });
});

describe("parseAlibabaProduct", () => {
  it("extracts product details from Alibaba-style structured metadata", async () => {
    const html = await fs.readFile(path.join(__dirname, "fixtures/alibaba-product.html"), "utf8");
    const product = parseAlibabaProduct(
      html,
      "https://www.alibaba.com/product-detail/industrial-wireless-barcode-scanner_1601234567890.html",
      "2026-03-30T00:00:00.000Z"
    );

    expect(product.title).toBe("Industrial Wireless Barcode Scanner");
    expect(product.price).toBe(89.5);
    expect(product.currency).toBe("USD");
    expect(product.category).toBe("Barcode Scanners");
    expect(product.rating).toBe(4.8);
    expect(product.reviewsCount).toBe(27);
    expect(product.upc).toBe("BW-900");
  });
});
