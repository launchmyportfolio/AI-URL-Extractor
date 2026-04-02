/**
 * Playwright scraper for loading books.toscrape product pages and returning final HTML.
 */
import { Browser, chromium } from "playwright";
import { env } from "../config/env";

export interface ScrapeResult {
  html: string;
  finalUrl: string;
}

let browserPromise: Promise<Browser> | null = null;

async function getBrowser(): Promise<Browser> {
  if (!browserPromise) {
    browserPromise = chromium.launch({
      headless: true
    });
  }

  return browserPromise;
}

export async function scrapeProductPage(url: string): Promise<ScrapeResult> {
  const browser = await getBrowser();
  const context = await browser.newContext({
    userAgent: env.USER_AGENT
  });
  const page = await context.newPage();

  try {
    await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: env.SCRAPE_TIMEOUT_MS
    });
    await page.waitForLoadState("networkidle", {
      timeout: env.SCRAPE_TIMEOUT_MS
    });

    return {
      html: await page.content(),
      finalUrl: page.url()
    };
  } finally {
    await page.close();
    await context.close();
  }
}
