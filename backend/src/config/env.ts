/**
 * Environment parsing and runtime-safe access for the offline Ollama scraper.
 */
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { z } from "zod";

function loadEnvironmentFile() {
  const envFileCandidates = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(__dirname, "../../.env"),
    path.resolve(__dirname, "../../../.env")
  ];

  for (const envFilePath of envFileCandidates) {
    if (fs.existsSync(envFilePath)) {
      dotenv.config({ path: envFilePath });
      break;
    }
  }
}

loadEnvironmentFile();

const booleanFromEnv = z.preprocess((value) => {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "string") {
    return ["1", "true", "yes", "on"].includes(value.toLowerCase());
  }

  return false;
}, z.boolean());

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  FRONTEND_URL: z.string().url().default("http://localhost:3000"),
  OLLAMA_URL: z.string().url().default("http://localhost:11434"),
  OLLAMA_PRIMARY_MODEL: z.string().default("qwen2.5"),
  OLLAMA_FALLBACK_MODEL: z.string().default("llama3"),
  DATABASE_URL: z.string().optional().or(z.literal("")).default(""),
  REDIS_URL: z.string().optional().or(z.literal("")).default(""),
  HISTORY_FILE_PATH: z.string().default("backend/data/history.json"),
  SCRAPE_TIMEOUT_MS: z.coerce.number().default(30000),
  EXTRACT_QUEUE_NAME: z
    .string()
    .min(1)
    .refine((value) => !value.includes(":"), {
      message: "EXTRACT_QUEUE_NAME must not contain ':' because BullMQ reserves colons."
    })
    .default("books-extract"),
  EXTRACTION_JOB_ATTEMPTS: z.coerce.number().default(2),
  WORKER_CONCURRENCY: z.coerce.number().default(2),
  ENABLE_INLINE_WORKER: booleanFromEnv.default(false),
  USE_QUEUE: booleanFromEnv.default(true),
  USER_AGENT: z
    .string()
    .default("Mozilla/5.0 (compatible; Ecommerce-AI-Scraper-Ollama/1.0; +http://localhost)"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info")
});

export const env = envSchema.parse(process.env);

export function isQueueConfigured(): boolean {
  return Boolean(env.REDIS_URL) && env.USE_QUEUE;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(env.DATABASE_URL);
}
