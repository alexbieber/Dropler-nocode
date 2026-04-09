import { anthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { LanguageModel } from "ai";

/** Gemini model id — override via GOOGLE_GENERATIVE_AI_MODEL */
export const GEMINI_MODEL =
  process.env.GOOGLE_GENERATIVE_AI_MODEL ?? "gemini-3.1-pro-preview";

/**
 * Google AI Studio / Gemini API key. Use either name in `.env.local`:
 * - `GOOGLE_GENERATIVE_AI_API_KEY` (what @ai-sdk/google documents)
 * - `GEMINI_API_KEY` (common alias if you paste from other docs)
 */
export function getGoogleGenerativeAiApiKey(): string | undefined {
  const primary = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  if (primary) return primary;
  const alt = process.env.GEMINI_API_KEY?.trim();
  if (alt) return alt;
  return undefined;
}

export function hasGoogleGenerativeAiApiKey(): boolean {
  return Boolean(getGoogleGenerativeAiApiKey());
}

/** Shared provider so chat + embeddings use the same key. */
export const googleProvider = createGoogleGenerativeAI({
  apiKey: getGoogleGenerativeAiApiKey(),
});

export function getLanguageModel(
  provider: "anthropic" | "google",
): LanguageModel {
  if (provider === "google") {
    return googleProvider(GEMINI_MODEL);
  }
  return anthropic("claude-sonnet-4-5");
}
