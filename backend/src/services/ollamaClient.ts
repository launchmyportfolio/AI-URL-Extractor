/**
 * Thin Ollama API client for local offline text generation.
 */
import { env } from "../config/env";

export async function generateWithOllama(params: { model: string; prompt: string }): Promise<string> {
  const response = await fetch(`${env.OLLAMA_URL}/api/generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: params.model,
      prompt: params.prompt,
      stream: false
    })
  });

  if (!response.ok) {
    throw new Error(`Ollama request failed for model ${params.model}: ${await response.text()}`);
  }

  const payload = (await response.json()) as { response?: string };
  if (!payload.response) {
    throw new Error(`Ollama returned an empty response for model ${params.model}.`);
  }

  return payload.response;
}
