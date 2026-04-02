/**
 * Host and parser detection helpers for supported ecommerce sources.
 */
export type ParserKind = "books-to-scrape" | "alibaba";

function normalizeHostname(hostname: string): string {
  return hostname.toLowerCase().replace(/\.$/, "");
}

export function isBooksToScrapeHost(hostname: string): boolean {
  return normalizeHostname(hostname) === "books.toscrape.com";
}

export function isAlibabaHost(hostname: string): boolean {
  const normalized = normalizeHostname(hostname);
  return (
    normalized === "alibaba.us" ||
    normalized === "www.alibaba.us" ||
    normalized === "alibaba.com" ||
    normalized === "www.alibaba.com" ||
    normalized.endsWith(".alibaba.us") ||
    normalized.endsWith(".alibaba.com")
  );
}

export function isSupportedProductUrl(url: string): boolean {
  try {
    const hostname = new URL(url).hostname;
    return isBooksToScrapeHost(hostname) || isAlibabaHost(hostname);
  } catch {
    return false;
  }
}

export function getParserKindForUrl(url: string): ParserKind {
  const hostname = new URL(url).hostname;

  if (isAlibabaHost(hostname)) {
    return "alibaba";
  }

  return "books-to-scrape";
}

export function getParserKindForFileName(fileName: string | undefined): ParserKind {
  if (fileName && /alibaba/i.test(fileName)) {
    return "alibaba";
  }

  return "books-to-scrape";
}

export function getSupportedUrlMessage(): string {
  return "Only books.toscrape.com and alibaba.us/alibaba.com product URLs are supported.";
}

export function buildUploadedFileUrl(fileName: string, parserKind: ParserKind): string {
  const safeName = encodeURIComponent((fileName || "upload.html").split("/").pop() ?? "upload.html");

  if (parserKind === "alibaba") {
    return `https://www.alibaba.com/product-detail/uploaded-${safeName}.html`;
  }

  return `https://books.toscrape.com/catalogue/uploaded/${safeName}`;
}
