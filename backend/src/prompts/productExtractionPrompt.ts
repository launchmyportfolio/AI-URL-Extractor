/**
 * Prompt templates for strict books.toscrape product extraction with Ollama.
 */
export interface ProductExtractionPromptContext {
  inputSource?: "url-scrape" | "file-upload";
  inputLabel?: string;
}

const schemaDefinition = `{
  "title": string|null,
  "price": number|null,
  "currency": string|null,
  "availability": string|null,
  "description": string|null,
  "category": string|null,
  "rating": number|null,
  "ratingText": string|null,
  "image": string|null,
  "productPageUrl": string|null,
  "upc": string|null,
  "productType": string|null,
  "tax": string|null,
  "priceExclTax": number|null,
  "priceInclTax": number|null,
  "reviewsCount": number|null,
  "stockCount": number|null,
  "scrapedAt": string|null
}`;

function buildInputContext(context: ProductExtractionPromptContext = {}): string {
  if (context.inputSource === "file-upload") {
    return `- The input came from an uploaded HTML/TXT file${context.inputLabel ? ` named "${context.inputLabel}"` : ""}.
- Treat the HTML as raw uploaded content, not a live browser session.
- Do not hallucinate missing canonical URLs or metadata. Use only what is present in the HTML and the provided context.`;
  }

  return "- The input came from a live page scrape.";
}

export function buildProductExtractionPrompt(
  html: string,
  productPageUrl: string,
  scrapedAt: string,
  context: ProductExtractionPromptContext = {}
): string {
  return `You are a strict HTML product extractor.

Rules:
1. Extract ONLY data that exists in the HTML.
2. Return ONLY valid JSON. No markdown. No explanation.
3. If a field is missing, return null.
4. Convert price into number without currency symbols.
5. Convert availability like 'In stock (22 available)' into:
   availability='In stock'
   stockCount=22

Return JSON in this exact schema:
${schemaDefinition}

Context:
- productPageUrl should be "${productPageUrl}"
- scrapedAt should be "${scrapedAt}"
- Currency symbol £ should be converted to GBP.
- Rating words One, Two, Three, Four, Five should be converted to numbers 1 to 5.
${buildInputContext(context)}

HTML:
<<<HTML_HERE>>>
${html}
<<<END_HTML>>>`;
}

export function buildRetryProductExtractionPrompt(
  html: string,
  productPageUrl: string,
  scrapedAt: string,
  feedback: string,
  context: ProductExtractionPromptContext = {}
): string {
  return `You are a strict HTML product extractor.

The previous response was invalid. Fix the JSON and follow every rule exactly.

Rules:
1. Extract ONLY data that exists in the HTML.
2. Return ONLY valid JSON. No markdown. No explanation.
3. If a field is missing, return null.
4. Convert price into number without currency symbols.
5. Convert availability like 'In stock (22 available)' into:
   availability='In stock'
   stockCount=22
6. Do not invent URLs, UPC values, or review counts.

Validation feedback:
${feedback}

Return JSON in this exact schema:
${schemaDefinition}

Context:
- productPageUrl should be "${productPageUrl}"
- scrapedAt should be "${scrapedAt}"
- Currency symbol £ should be converted to GBP.
${buildInputContext(context)}

HTML:
<<<HTML_HERE>>>
${html}
<<<END_HTML>>>`;
}
