/**
 * HTML cleaning helpers that reduce prompt size before sending content to Ollama.
 */
import * as cheerio from "cheerio";

export interface CleanHtmlResult {
  cleanedHtml: string;
  visibleText: string;
  aiInput: string;
}

export function cleanHtml(html: string, maxChars = 18000): CleanHtmlResult {
  const $ = cheerio.load(html);

  $("script, style, noscript, svg, iframe, footer, form, link").remove();
  $(".side_categories, .pager, .next, .previous").remove();

  const cleanedHtml = $.html();
  const visibleText = $("body").text().replace(/\s+/g, " ").trim();
  const aiInput = `${cleanedHtml}\n\nVISIBLE_TEXT:\n${visibleText}`.slice(0, maxChars);

  return {
    cleanedHtml,
    visibleText,
    aiInput
  };
}
