/**
 * Alibaba-oriented parser that prefers structured metadata and schema.org Product payloads.
 */
import * as cheerio from "cheerio";
import { AiExtractedProduct } from "../schemas/productSchema";

type UnknownRecord = Record<string, unknown>;

function normalizeWhitespace(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized || null;
}

function firstNonEmpty(...values: Array<string | null | undefined>): string | null {
  for (const value of values) {
    const normalized = normalizeWhitespace(value);
    if (normalized) {
      return normalized;
    }
  }

  return null;
}

function firstNumber(...values: Array<number | string | null | undefined>): number | null {
  for (const value of values) {
    const parsed = parseNumber(value);
    if (parsed !== null) {
      return parsed;
    }
  }

  return null;
}

function parseNumber(value: number | string | null | undefined): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value !== "string") {
    return null;
  }

  const match = value.replace(/,/g, "").match(/-?\d+(?:\.\d+)?/);
  if (!match) {
    return null;
  }

  const numeric = Number(match[0]);
  return Number.isFinite(numeric) ? Number(numeric.toFixed(2)) : null;
}

function parseCurrency(value: string | null | undefined): string | null {
  const normalized = normalizeWhitespace(value);
  if (!normalized) {
    return null;
  }

  if (/usd|\$/i.test(normalized)) {
    return "USD";
  }

  if (/eur|€/i.test(normalized)) {
    return "EUR";
  }

  if (/gbp|£/i.test(normalized)) {
    return "GBP";
  }

  return null;
}

function getString(value: unknown): string | null {
  if (typeof value === "string") {
    return normalizeWhitespace(value);
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }

  return null;
}

function getRecord(value: unknown): UnknownRecord | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as UnknownRecord;
  }

  return null;
}

function getArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function pickImage(value: unknown): string | null {
  if (typeof value === "string") {
    return normalizeWhitespace(value);
  }

  if (Array.isArray(value)) {
    for (const entry of value) {
      const candidate = pickImage(entry);
      if (candidate) {
        return candidate;
      }
    }
  }

  if (value && typeof value === "object") {
    const record = value as UnknownRecord;
    return getString(record.url) ?? getString(record.contentUrl);
  }

  return null;
}

function readMeta($: cheerio.CheerioAPI, selectors: string[]): string | null {
  for (const selector of selectors) {
    const attribute = selector.startsWith("meta") ? "content" : "href";
    const value = $(selector).first().attr(attribute);
    const normalized = normalizeWhitespace(value);
    if (normalized) {
      return normalized;
    }
  }

  return null;
}

function absoluteUrl(candidate: string | null, baseUrl: string): string | null {
  if (!candidate) {
    return null;
  }

  try {
    return new URL(candidate, baseUrl).toString();
  } catch {
    return null;
  }
}

function parseJsonLdBlocks($: cheerio.CheerioAPI): unknown[] {
  const blocks: unknown[] = [];

  $('script[type="application/ld+json"]').each((_, element) => {
    const raw = $(element).contents().text().trim();
    if (!raw) {
      return;
    }

    try {
      blocks.push(JSON.parse(raw));
    } catch {
      return;
    }
  });

  return blocks;
}

function flattenJsonLd(nodes: unknown[]): UnknownRecord[] {
  const flattened: UnknownRecord[] = [];

  for (const node of nodes) {
    if (Array.isArray(node)) {
      flattened.push(...flattenJsonLd(node));
      continue;
    }

    const record = getRecord(node);
    if (!record) {
      continue;
    }

    flattened.push(record);

    if (record["@graph"]) {
      flattened.push(...flattenJsonLd(getArray(record["@graph"])));
    }
  }

  return flattened;
}

function hasProductType(record: UnknownRecord): boolean {
  const type = record["@type"];

  if (typeof type === "string") {
    return type.toLowerCase() === "product";
  }

  if (Array.isArray(type)) {
    return type.some((entry) => typeof entry === "string" && entry.toLowerCase() === "product");
  }

  return false;
}

function findProductNode(nodes: UnknownRecord[]): UnknownRecord | null {
  return nodes.find((node) => hasProductType(node)) ?? null;
}

function findOffer(productNode: UnknownRecord | null): UnknownRecord | null {
  if (!productNode) {
    return null;
  }

  const offers = productNode.offers;
  if (Array.isArray(offers)) {
    return offers.map(getRecord).find((offer): offer is UnknownRecord => Boolean(offer)) ?? null;
  }

  return getRecord(offers);
}

function findAggregateRating(productNode: UnknownRecord | null): UnknownRecord | null {
  return productNode ? getRecord(productNode.aggregateRating) : null;
}

function normalizeAvailability(value: string | null): string | null {
  if (!value) {
    return null;
  }

  const schemaMatch = value.match(/\/([A-Za-z]+)$/);
  if (!schemaMatch) {
    return value;
  }

  return schemaMatch[1].replace(/([a-z])([A-Z])/g, "$1 $2");
}

function extractCategory($: cheerio.CheerioAPI, productNode: UnknownRecord | null): string | null {
  const breadcrumb = $('[aria-label*="breadcrumb" i] a, nav.breadcrumb a, .breadcrumb a')
    .map((_, element) => $(element).text().trim())
    .get()
    .filter(Boolean);

  return firstNonEmpty(
    getString(productNode?.category),
    breadcrumb[breadcrumb.length - 1] ?? null,
    $('[data-testid*="breadcrumb"] a').last().text()
  );
}

function extractLabeledValue($: cheerio.CheerioAPI, labels: string[]): string | null {
  const normalizedLabels = labels.map((label) => label.toLowerCase());
  const candidates = $("tr, li, div, span");

  for (const element of candidates.toArray()) {
    const text = normalizeWhitespace($(element).text());
    if (!text) {
      continue;
    }

    const lower = text.toLowerCase();
    const label = normalizedLabels.find((entry) => lower.startsWith(entry.toLowerCase()));
    if (!label) {
      continue;
    }

    const exact = text.replace(new RegExp(`^${label}\\s*[:：-]?\\s*`, "i"), "");
    const normalized = normalizeWhitespace(exact);
    if (normalized && normalized.toLowerCase() !== label) {
      return normalized;
    }
  }

  return null;
}

export function parseAlibabaProduct(html: string, productPageUrl: string, scrapedAt: string): AiExtractedProduct {
  const $ = cheerio.load(html);
  const productNode = findProductNode(flattenJsonLd(parseJsonLdBlocks($)));
  const offerNode = findOffer(productNode);
  const aggregateRating = findAggregateRating(productNode);

  const title = firstNonEmpty(
    getString(productNode?.name),
    readMeta($, ['meta[property="og:title"]', 'meta[name="twitter:title"]']),
    $("h1").first().text()
  );
  const description = firstNonEmpty(
    getString(productNode?.description),
    readMeta($, ['meta[property="og:description"]', 'meta[name="description"]'])
  );
  const image = absoluteUrl(
    firstNonEmpty(
      pickImage(productNode?.image),
      readMeta($, ['meta[property="og:image"]', 'meta[name="twitter:image"]']),
      $('img[src*="alicdn.com"]').first().attr("src")
    ),
    productPageUrl
  );
  const priceText = firstNonEmpty(
    getString(offerNode?.price),
    readMeta($, ['meta[property="product:price:amount"]', 'meta[property="og:price:amount"]']),
    $('[class*="price"]').first().text()
  );
  const currencyText = firstNonEmpty(
    getString(offerNode?.priceCurrency),
    readMeta($, ['meta[property="product:price:currency"]', 'meta[property="og:price:currency"]']),
    priceText
  );
  const availability = firstNonEmpty(
    normalizeAvailability(getString(offerNode?.availability)),
    extractLabeledValue($, ["availability", "supply ability", "status"])
  );
  const rating = firstNumber(
    getString(aggregateRating?.ratingValue),
    $('[class*="rating"]').first().text()
  );
  const reviewsCount = firstNumber(
    getString(aggregateRating?.reviewCount),
    getString(aggregateRating?.ratingCount)
  );
  const upc = firstNonEmpty(
    getString(productNode?.sku),
    getString(productNode?.mpn),
    getString(productNode?.gtin13),
    getString(productNode?.productID),
    extractLabeledValue($, ["sku", "model number", "item no", "item number"])
  );

  return {
    title,
    price: parseNumber(priceText),
    currency: parseCurrency(currencyText),
    availability,
    description,
    category: extractCategory($, productNode),
    rating,
    ratingText: rating !== null ? String(rating) : null,
    image,
    productPageUrl,
    upc,
    productType: firstNonEmpty(getString(productNode?.category), extractLabeledValue($, ["type"])),
    tax: null,
    priceExclTax: parseNumber(getString(offerNode?.price)),
    priceInclTax: parseNumber(getString(offerNode?.price)),
    reviewsCount: reviewsCount !== null ? Math.round(reviewsCount) : null,
    stockCount: null,
    scrapedAt
  };
}
