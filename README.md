<!-- Documentation for the Ecommerce-AI-Scraper-Ollama project. -->
# Ecommerce-AI-Scraper-Ollama

Production-ready full-stack scraper for `https://books.toscrape.com` that combines:

- Playwright for reliable HTML capture
- Cheerio for deterministic books.toscrape parsing
- Ollama for free local AI extraction
- Zod for schema validation
- BullMQ + Redis queue support with direct-execution fallback
- PostgreSQL history storage with JSON-file fallback
- Next.js + TailwindCSS admin dashboard

The project uses **Ollama only** for AI extraction. It does **not** use OpenAI or any paid API.

Deployment notes, Git cleanup, and hosting options are documented in `DEPLOYMENT.md`.

## Features

- `POST /api/extract` accepts a books.toscrape product URL and returns validated product JSON.
- `POST /api/extract-file` accepts an uploaded `.html` or `.txt` file containing HTML and returns validated product JSON.
- `GET /api/health` reports service health, queue mode, storage mode, and Ollama config.
- `GET /api/history` returns recent extractions.
- Deterministic parser for books.toscrape:
  - title from `h1`
  - price from `.price_color`
  - availability from `.availability`
  - description from `#product_description + p`
  - category from `.breadcrumb li a`
  - rating from `.star-rating`
  - image from `.item.active img`
  - product info table values for UPC, prices, tax, type, and reviews
- AI extraction through local Ollama with:
  - strict JSON-only prompt
  - `qwen2.5` primary model
  - `llama3` fallback model
  - one retry with a stricter prompt when needed
- Confidence scoring:
  - DOM/Cheerio extraction = `0.95`
  - Ollama extraction = `0.70`
  - Missing field = `0.0`

## Folder Structure

```text
.
├─ backend/
│  ├─ src/
│  │  ├─ api/
│  │  ├─ config/
│  │  ├─ db/
│  │  ├─ prompts/
│  │  ├─ queue/
│  │  ├─ schemas/
│  │  ├─ services/
│  │  ├─ storage/
│  │  └─ workers/
│  └─ test/
├─ frontend/
│  ├─ app/
│  ├─ components/
│  ├─ hooks/
│  └─ pages/
├─ docker-compose.yml
├─ .env
├─ .env.example
└─ README.md
```

## 1. Install Ollama

Install Ollama on your machine, then start it locally.

Linux/macOS/Windows instructions are available from Ollama, but the project assumes the API is reachable at:

```text
http://localhost:11434
```

For Docker Compose, the container-specific Ollama host is injected automatically by `docker-compose.yml`.

## 2. Pull the Model

Pull the default model:

```bash
ollama pull qwen2.5
```

Recommended fallback model:

```bash
ollama pull llama3
```

## 3. Configure Environment

The repo already includes `.env` and `.env.example`.

The checked-in `.env` is set up for local host-based development, so `cd backend && npm run dev` and `cd backend && npm run worker` can use it directly.

Important variables:

- `OLLAMA_URL`
- `OLLAMA_PRIMARY_MODEL=qwen2.5`
- `OLLAMA_FALLBACK_MODEL=llama3`
- `DATABASE_URL`
- `REDIS_URL`
- `USE_QUEUE`

Docker Compose overrides the container-only service hostnames for Postgres, Redis, Ollama, and the frontend-to-backend proxy automatically.

If Postgres is unavailable, you can clear `DATABASE_URL` and the app will store extraction history in `backend/data/history.json`.

If Redis is unavailable, the API falls back to direct execution mode automatically.

## 4. Start the Stack with Docker Compose

Ollama is **not** included in Docker. Run Ollama locally on your machine first.

Then start the app stack:

```bash
docker-compose up --build
```

Services:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:4000`
- Postgres: `localhost:5432`
- Redis: `localhost:6379`

## 5. Test the API with curl

Sample URL:

```text
https://books.toscrape.com/catalogue/a-light-in-the-attic_1000/index.html
```

Extract a product:

```bash
curl -X POST http://localhost:4000/api/extract \
  -H "Content-Type: application/json" \
  -d '{"url":"https://books.toscrape.com/catalogue/a-light-in-the-attic_1000/index.html"}'
```

Extract from an uploaded HTML file:

```bash
curl -X POST http://localhost:4000/api/extract-file \
  -F "file=@sample.html"
```

Check health:

```bash
curl http://localhost:4000/api/health
```

Read history:

```bash
curl http://localhost:4000/api/history
```

## 6. Test the UI

Open:

```text
http://localhost:3000
```

Use either:

- `Extract From URL` for live page scraping
- `Extract From HTML File` for uploaded `.html` or `.txt` content
- `Use Sample HTML Fixture` to auto-load `frontend/public/sample.html`

The dashboard shows:

- formatted JSON response
- per-field confidence scores
- image preview
- clear error messages

## Architecture Overview

### Backend

- `backend/src/services/playwrightScraper.ts` loads product pages with Playwright Chromium.
- `backend/src/services/htmlCleaner.ts` reduces HTML size for Ollama prompting.
- `backend/src/services/booksToScrapeParser.ts` performs deterministic DOM extraction.
- `backend/src/prompts/productExtractionPrompt.ts` contains strict JSON-only Ollama prompts.
- `backend/src/services/ollamaClient.ts` calls the Ollama API.
- `backend/src/services/aiExtractor.ts` validates Ollama output and retries once when needed.
- `backend/src/services/mergeProduct.ts` prefers DOM values and fills gaps from AI.
- `backend/src/schemas/productSchema.ts` validates the final payload with Zod.
- `backend/src/storage/historyStore.ts` stores history in Postgres or JSON.
- `backend/src/queue/extractQueue.ts` uses BullMQ when Redis is available and falls back to direct execution otherwise.
- `backend/src/api/extractFile.ts` accepts multipart file uploads with Multer and routes uploaded HTML into the same extraction pipeline.

### Frontend

- `frontend/pages/index.tsx` provides the main admin dashboard.
- `frontend/components/UrlTester.tsx` renders both the URL form and the file-upload form, plus preview and JSON results.
- `frontend/hooks/useExtractor.ts` calls the backend proxy routes.
- `frontend/pages/api/extract.ts`, `frontend/pages/api/extract-file.ts`, and `frontend/pages/api/history.ts` proxy requests to the backend.

## Prompt Design

The prompt file is:

- `backend/src/prompts/productExtractionPrompt.ts`

It enforces:

- JSON only
- null for missing fields
- price normalization to numbers
- availability splitting into `availability` and `stockCount`
- no hallucinated values

## Queue and Storage Modes

- If Redis is available and `USE_QUEUE=true`, `/api/extract` creates a BullMQ job and the worker processes it.
- `/api/extract-file` always processes the uploaded HTML directly and does not require Playwright.
- If Redis is unavailable, the API executes extraction directly.
- If `DATABASE_URL` is set and reachable, results are stored in Postgres tables:
  - `extracted_products`
  - `extraction_logs`
- If Postgres is unavailable, extraction history is stored in a local JSON file.

## Testing

Backend Jest tests included:

- parser extracts correct title/price from a saved HTML fixture
- validator rejects wrong schema
- AI extractor handles invalid JSON output
- extract-file endpoint accepts an uploaded HTML fixture and returns the expected product

Run tests locally:

```bash
cd backend
npm install
npm test
```

## Local Development Without Docker

Backend:

```bash
cd backend
npm install
npm run playwright:install
npm run dev
```

Worker:

```bash
cd backend
npm run worker
```

For queued extraction, Redis must be running on `localhost:6379`. An easy option is:

```bash
docker compose up redis postgres
```

The default BullMQ queue name is `books-extract`. If you override `EXTRACT_QUEUE_NAME`, avoid `:` characters because BullMQ reserves them internally.

Frontend:

```bash
cd frontend
npm install
npm run dev
```

## Notes

- This project is intentionally offline-friendly after installing Ollama and the models.
- No OpenAI code path is used.
- The deterministic parser makes the books.toscrape extraction fast and reliable, while Ollama demonstrates local AI extraction and fallback filling.
