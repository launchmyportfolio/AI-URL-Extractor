/**
 * API route for extracting product data from uploaded HTML/TXT files.
 */
import path from "path";
import { Router } from "express";
import multer from "multer";
import { ExtractionResponse } from "../schemas/productSchema";

const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024;
const allowedExtensions = new Set([".html", ".txt"]);

export interface ExtractFileRouterDeps {
  submitExtractionFile: (input: { fileName: string; html: string }) => Promise<ExtractionResponse>;
}

function createUploadMiddleware() {
  return multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MAX_UPLOAD_SIZE_BYTES
    },
    fileFilter: (_req, file, callback) => {
      const extension = path.extname(file.originalname).toLowerCase();

      if (!allowedExtensions.has(extension)) {
        callback(new Error("Invalid file upload. Only .html and .txt files are allowed."));
        return;
      }

      callback(null, true);
    }
  });
}

export function createExtractFileRouter(deps: ExtractFileRouterDeps): Router {
  const router = Router();
  const upload = createUploadMiddleware();

  router.post("/api/extract-file", (req, res, next) => {
    upload.single("file")(req, res, async (error) => {
      if (error) {
        next(error);
        return;
      }

      try {
        if (!req.file) {
          throw new Error("Invalid file upload. Provide a .html or .txt file in the 'file' field.");
        }

        const html = req.file.buffer.toString("utf8");
        const result = await deps.submitExtractionFile({
          fileName: req.file.originalname,
          html
        });

        res.json(result);
      } catch (routeError) {
        next(routeError);
      }
    });
  });

  return router;
}
