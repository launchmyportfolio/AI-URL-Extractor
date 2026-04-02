-- Initial schema for Ecommerce-AI-Scraper-Ollama persistence.
CREATE TABLE IF NOT EXISTS extracted_products (
  id TEXT PRIMARY KEY,
  request_url TEXT NOT NULL,
  final_url TEXT NOT NULL,
  product JSONB NOT NULL,
  confidence JSONB NOT NULL,
  source JSONB NOT NULL,
  raw_html TEXT,
  created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS extraction_logs (
  id BIGSERIAL PRIMARY KEY,
  request_url TEXT NOT NULL,
  status TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
