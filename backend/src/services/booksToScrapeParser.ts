/**
 * Deterministic books.toscrape.com parser using Cheerio selectors tailored to the site structure.
 */
import * as cheerio from "cheerio";
import { AiExtractedProduct } from "../schemas/productSchema";

const ratingMap: Record<string, number> = {
  One: 1,
  Two: 2,
  Three: 3,
  Four: 4,
  Five: 5
};

function parsePrice(value: string | null | undefined): number | null {
  if (!value) {
    return null;
  }

  const numeric = Number(value.replace(/[^\d.]/g, ""));
  return Number.isFinite(numeric) ? Number(numeric.toFixed(2)) : null;
}

function parseCurrency(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  if (value.includes("£")) {
    return "GBP";
  }

  return null;
}

function parseAvailability(value: string): { availability: string | null; stockCount: number | null } {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return {
      availability: null,
      stockCount: null
    };
  }

  const stockMatch = normalized.match(/\((\d+)\s+available\)/i);
  const availability = normalized.replace(/\(\d+\s+available\)/i, "").trim();

  return {
    availability: availability || normalized,
    stockCount: stockMatch ? Number(stockMatch[1]) : null
  };
}

function tableValue($: cheerio.CheerioAPI, label: string): string | null {
  const row = $("table.table.table-striped tr")
    .filter((_, element) => $(element).find("th").text().trim() === label)
    .first();

  const value = row.find("td").text().trim();
  return value || null;
}

export function parseBooksToScrapeProduct(
  html: string,
  productPageUrl: string,
  scrapedAt: string
): AiExtractedProduct {
  const $ = cheerio.load(html);

  const title = $("div.product_main h1").first().text().trim() || null;
  const priceText = $(".price_color").first().text().trim() || null;
  const availabilityText = $(".availability").first().text().trim();
  const description = $("#product_description").next("p").text().trim() || null;
  const categoryAnchors = $(".breadcrumb li a")
    .map((_, element) => $(element).text().trim())
    .get()
    .filter(Boolean);
  const category =
    categoryAnchors.length >= 3 ? categoryAnchors[2] : categoryAnchors[categoryAnchors.length - 1] ?? null;
  const ratingClass = $(".star-rating").first().attr("class") ?? "";
  const ratingText = Object.keys(ratingMap).find((label) => ratingClass.includes(label)) ?? null;
  const rating = ratingText ? ratingMap[ratingText] : null;
  const imageSrc = $(".item.active img").first().attr("src") ?? null;
  const image = imageSrc ? new URL(imageSrc, productPageUrl).toString() : null;

  const { availability, stockCount } = parseAvailability(availabilityText);
  const priceExclTax = parsePrice(tableValue($, "Price (excl. tax)"));
  const priceInclTax = parsePrice(tableValue($, "Price (incl. tax)"));
  const reviewsCountText = tableValue($, "Number of reviews");

  return {
    title,
    price: parsePrice(priceText),
    currency: parseCurrency(priceText),
    availability,
    description,
    category,
    rating,
    ratingText,
    image,
    productPageUrl,
    upc: tableValue($, "UPC"),
    productType: tableValue($, "Product Type"),
    tax: tableValue($, "Tax"),
    priceExclTax,
    priceInclTax,
    reviewsCount: reviewsCountText ? Number(reviewsCountText) : null,
    stockCount,
    scrapedAt
  };
}
