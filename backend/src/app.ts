/**
 * Express application bootstrap for the Ecommerce-AI-Scraper-Ollama backend.
 */
import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import multer from "multer";
import { ZodError } from "zod";
import { createExtractRouter } from "./api/extract";
import { createExtractFileRouter } from "./api/extractFile";
import { env } from "./config/env";
import { submitExtractionJob, startExtractionWorker } from "./queue/extractQueue";
import { createExtractionService, ExtractionService } from "./services/extractionService";

export function createApp(service: ExtractionService = createExtractionService()) {
  const app = express();

  app.use(
    cors({
      origin: env.FRONTEND_URL
    })
  );
  app.use(express.json());

  app.use(
    createExtractRouter({
      submitExtraction: (url) => submitExtractionJob(url, (jobUrl) => service.extractUrl(jobUrl)),
      getHistory: () => service.getHistory(),
      getStorageMode: () => service.getStorageMode()
    })
  );
  app.use(
    createExtractFileRouter({
      submitExtractionFile: (input) => service.extractFile(input)
    })
  );

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof ZodError) {
      res.status(400).json({
        status: "error",
        message: "Invalid request payload.",
        issues: error.flatten()
      });
      return;
    }

    if (error instanceof multer.MulterError) {
      const message =
        error.code === "LIMIT_FILE_SIZE"
          ? "Invalid file upload. Maximum file size is 5 MB."
          : `Invalid file upload. ${error.message}`;

      res.status(400).json({
        status: "error",
        message
      });
      return;
    }

    const message = error instanceof Error ? error.message : "Unexpected server error.";
    const status = /supported|invalid|only \.html|empty|required/i.test(message) ? 400 : 500;

    res.status(status).json({
      status: "error",
      message
    });
  });

  return app;
}

async function bootstrap() {
  const service = createExtractionService();

  if (env.ENABLE_INLINE_WORKER && env.NODE_ENV !== "test") {
    const worker = await startExtractionWorker((url) => service.extractUrl(url));

    if (!worker) {
      console.warn(
        "Inline BullMQ worker was not started. Falling back to direct extraction until Redis is reachable."
      );
    }
  }

  createApp(service).listen(env.PORT, () => {
    console.log(`Backend API listening on port ${env.PORT}`);
  });
}

if (require.main === module) {
  bootstrap().catch((error) => {
    console.error("Failed to start backend application:", error);
    process.exit(1);
  });
}
