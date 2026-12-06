import "server-only";
import { generateText, Output, type ModelMessage } from "ai";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import type { z } from "zod";

const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
  headers: { "X-Title": "Saathi" },
});

export const model = () => openrouter.chat(process.env.OPENROUTER_MODEL || "qwen/qwen4-35b-a3b");

/**
 * Structured extraction. Every LLM call in Saathi goes through here and returns
 * data validated against a zod schema, never free text.
 */
export async function extract<S extends z.ZodType>(opts: {
  schema: S;
  system: string;
  prompt?: string;
  messages?: ModelMessage[];
  temperature?: number;
}): Promise<z.infer<S>> {
  const { output } = await generateText({
    model: model(),
    system: opts.system,
    ...(opts.messages ? { messages: opts.messages } : { prompt: opts.prompt ?? "" }),
    output: Output.object({ schema: opts.schema }),
    temperature: opts.temperature ?? 0.1,
    maxRetries: 2,
  });
  return output as z.infer<S>;
}
