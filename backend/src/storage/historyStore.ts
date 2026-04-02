/**
 * Persistence layer with PostgreSQL storage when configured and JSON-file fallback otherwise.
 */
import fs from "fs/promises";
import path from "path";
import { Pool } from "pg";
import { env, isDatabaseConfigured } from "../config/env";
import { ExtractionRecord } from "../schemas/productSchema";

export interface HistoryLogInput {
  status: "success" | "error";
  message: string;
}

interface FileStoreShape {
  extracted_products: ExtractionRecord[];
  extraction_logs: Array<HistoryLogInput & { createdAt: string; requestUrl: string }>;
}

export interface HistoryStore {
  saveExtraction(record: ExtractionRecord, log: HistoryLogInput): Promise<void>;
  getHistory(): Promise<ExtractionRecord[]>;
  getMode(): "postgres" | "file";
}

let pool: Pool | null = null;
let dbReady = false;

async function ensureDb(): Promise<Pool> {
  if (!env.DATABASE_URL) {
    throw new Error("Database is not configured.");
  }

  if (!pool) {
    pool = new Pool({
      connectionString: env.DATABASE_URL
    });
  }

  if (!dbReady) {
    await pool.query(`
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
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS extraction_logs (
        id BIGSERIAL PRIMARY KEY,
        request_url TEXT NOT NULL,
        status TEXT NOT NULL,
        message TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    dbReady = true;
  }

  return pool;
}

async function ensureFileStore(): Promise<string> {
  const filePath = path.resolve(process.cwd(), env.HISTORY_FILE_PATH);
  await fs.mkdir(path.dirname(filePath), { recursive: true });

  try {
    await fs.access(filePath);
  } catch {
    const initial: FileStoreShape = {
      extracted_products: [],
      extraction_logs: []
    };
    await fs.writeFile(filePath, JSON.stringify(initial, null, 2), "utf8");
  }

  return filePath;
}

async function readFileStore(filePath: string): Promise<FileStoreShape> {
  const raw = await fs.readFile(filePath, "utf8");
  return JSON.parse(raw) as FileStoreShape;
}

export function createHistoryStore(): HistoryStore {
  return {
    async saveExtraction(record, log) {
      if (isDatabaseConfigured()) {
        try {
          const db = await ensureDb();
          await db.query(
            `
            INSERT INTO extracted_products (
              id, request_url, final_url, product, confidence, source, raw_html, created_at
            ) VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb, $7, $8)
            `,
            [
              record.id,
              record.requestUrl,
              record.finalUrl,
              JSON.stringify(record.product),
              JSON.stringify(record.confidence),
              JSON.stringify(record.source),
              record.rawHtml ?? null,
              record.createdAt
            ]
          );

          await db.query(
            `
            INSERT INTO extraction_logs (request_url, status, message)
            VALUES ($1, $2, $3)
            `,
            [record.requestUrl, log.status, log.message]
          );

          return;
        } catch (error) {
          console.warn("Postgres persistence failed, falling back to JSON file.", error);
        }
      }

      const filePath = await ensureFileStore();
      const current = await readFileStore(filePath);
      current.extracted_products.unshift(record);
      current.extraction_logs.unshift({
        requestUrl: record.requestUrl,
        createdAt: record.createdAt,
        ...log
      });
      await fs.writeFile(filePath, JSON.stringify(current, null, 2), "utf8");
    },

    async getHistory() {
      if (isDatabaseConfigured()) {
        try {
          const db = await ensureDb();
          const result = await db.query<{
            id: string;
            request_url: string;
            final_url: string;
            product: ExtractionRecord["product"];
            confidence: ExtractionRecord["confidence"];
            source: ExtractionRecord["source"];
            raw_html: string | null;
            created_at: string;
          }>(`
            SELECT id, request_url, final_url, product, confidence, source, raw_html, created_at
            FROM extracted_products
            ORDER BY created_at DESC
            LIMIT 20
          `);

          return result.rows.map((row) => ({
            id: row.id,
            requestUrl: row.request_url,
            finalUrl: row.final_url,
            product: row.product,
            confidence: row.confidence,
            source: row.source,
            rawHtml: row.raw_html ?? undefined,
            createdAt: new Date(row.created_at).toISOString()
          }));
        } catch (error) {
          console.warn("Postgres history read failed, falling back to JSON file.", error);
        }
      }

      const filePath = await ensureFileStore();
      const current = await readFileStore(filePath);
      return current.extracted_products.slice(0, 20);
    },

    getMode() {
      return isDatabaseConfigured() ? "postgres" : "file";
    }
  };
}
