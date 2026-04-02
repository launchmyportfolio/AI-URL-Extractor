/**
 * BullMQ queue wrapper with graceful fallback to direct execution if Redis is unavailable.
 */
import { Job, Queue, QueueEvents, Worker } from "bullmq";
import IORedis from "ioredis";
import { env, isQueueConfigured } from "../config/env";
import { ExtractionResponse } from "../schemas/productSchema";

export interface ExtractJobPayload {
  url: string;
}

let connection: IORedis | null = null;
let queue: Queue<ExtractJobPayload, ExtractionResponse> | null = null;
let queueEvents: QueueEvents | null = null;

async function resetConnection(redis: IORedis) {
  try {
    await redis.quit();
  } catch {
    redis.disconnect();
  }

  if (connection === redis) {
    connection = null;
    queue = null;
    queueEvents = null;
  }
}

function getConnection(): IORedis | null {
  if (!isQueueConfigured() || !env.REDIS_URL) {
    return null;
  }

  if (!connection) {
    connection = new IORedis(env.REDIS_URL, {
      maxRetriesPerRequest: null,
      lazyConnect: true,
      enableOfflineQueue: false,
      retryStrategy: () => null
    });
    connection.on("error", () => {
      // Connection availability is handled explicitly by the queue bootstrap/fallback paths.
    });
  }

  return connection;
}

async function canReachRedis(redis: IORedis): Promise<boolean> {
  try {
    if (redis.status === "wait") {
      await redis.connect();
    }

    await redis.ping();
    return true;
  } catch {
    await resetConnection(redis);
    return false;
  }
}

function getQueue(): Queue<ExtractJobPayload, ExtractionResponse> | null {
  const redis = getConnection();
  if (!redis) {
    return null;
  }

  if (!queue) {
    queue = new Queue<ExtractJobPayload, ExtractionResponse>(env.EXTRACT_QUEUE_NAME, {
      connection: redis,
      defaultJobOptions: {
        attempts: env.EXTRACTION_JOB_ATTEMPTS,
        backoff: {
          type: "exponential",
          delay: 1000
        },
        removeOnComplete: 50,
        removeOnFail: 50
      }
    });
  }

  return queue;
}

function getQueueEvents(): QueueEvents | null {
  const redis = getConnection();
  if (!redis) {
    return null;
  }

  if (!queueEvents) {
    queueEvents = new QueueEvents(env.EXTRACT_QUEUE_NAME, { connection: redis });
  }

  return queueEvents;
}

export async function submitExtractionJob(
  url: string,
  directProcessor: (url: string) => Promise<ExtractionResponse>
): Promise<ExtractionResponse> {
  const activeQueue = getQueue();
  const activeEvents = getQueueEvents();

  if (!activeQueue || !activeEvents) {
    return directProcessor(url);
  }

  try {
    const job = await activeQueue.add("extract", { url });
    return job.waitUntilFinished(activeEvents);
  } catch {
    return directProcessor(url);
  }
}

export async function startExtractionWorker(
  processor: (url: string) => Promise<ExtractionResponse>
): Promise<Worker<ExtractJobPayload, ExtractionResponse> | null> {
  const redis = getConnection();
  if (!redis) {
    return null;
  }

  if (!(await canReachRedis(redis))) {
    return null;
  }

  return new Worker<ExtractJobPayload, ExtractionResponse>(
    env.EXTRACT_QUEUE_NAME,
    async (job: Job<ExtractJobPayload>) => processor(job.data.url),
    {
      connection: redis,
      concurrency: env.WORKER_CONCURRENCY
    }
  );
}
