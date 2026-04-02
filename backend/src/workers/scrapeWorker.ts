/**
 * Dedicated BullMQ worker entrypoint. It no-ops when queue mode is disabled or Redis is not configured.
 */
import { startExtractionWorker } from "../queue/extractQueue";
import { createExtractionService } from "../services/extractionService";

async function bootstrapWorker() {
  const service = createExtractionService();
  const worker = await startExtractionWorker((url) => service.extractUrl(url));

  if (!worker) {
    console.log(
      "BullMQ worker not started. Ensure USE_QUEUE=true and REDIS_URL is set to a reachable Redis server."
    );
    return;
  }

  worker.on("completed", (job) => {
    console.log(`Extraction job completed: ${job.id}`);
  });

  worker.on("failed", (job, error) => {
    console.error(`Extraction job failed: ${job?.id}`, error);
  });
}

if (require.main === module) {
  bootstrapWorker().catch((error) => {
    console.error("Failed to start extraction worker:", error);
    process.exit(1);
  });
}
