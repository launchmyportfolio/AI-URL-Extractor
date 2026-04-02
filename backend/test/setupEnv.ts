/**
 * Test environment defaults so unit tests can run without Redis, Postgres, or Ollama.
 */
process.env.NODE_ENV = "test";
process.env.FRONTEND_URL = "http://localhost:3000";
process.env.OLLAMA_URL = "http://localhost:11434";
process.env.OLLAMA_PRIMARY_MODEL = "qwen2.5";
process.env.OLLAMA_FALLBACK_MODEL = "llama3";
process.env.DATABASE_URL = "";
process.env.REDIS_URL = "";
process.env.USE_QUEUE = "false";
process.env.ENABLE_INLINE_WORKER = "false";
process.env.HISTORY_FILE_PATH = "/tmp/ecommerce-ai-scraper-ollama-history-test.json";
