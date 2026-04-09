import { embed, embedMany } from "ai";

import { googleProvider, hasGoogleGenerativeAiApiKey } from "@/lib/agents/model";

import { cosineSimilarity } from "./cosine-similarity";
import { scoreLexical } from "./lexical-relevance";

export type RelevantFile = {
  path: string;
  content: string;
  /** Higher = better match (lexical score or cosine). */
  score: number;
};

export type FindRelevantOptions = {
  topK?: number;
  /** Characters of each file fed to embedding / lexical content (prefix). */
  contentPrefixLen?: number;
  /** Force lexical ranking to avoid embedding API latency. */
  strategy?: "auto" | "lexical";
};

const DEFAULT_TOP_K = 5;
const DEFAULT_PREFIX = 10_000;
const EMBEDDING_MODEL_ID = "gemini-embedding-001" as const;

function canUseGoogleEmbeddings(): boolean {
  return hasGoogleGenerativeAiApiKey();
}

async function findRelevantWithEmbeddings(
  query: string,
  currentFiles: Record<string, string>,
  topK: number,
  prefixLen: number,
): Promise<RelevantFile[]> {
  const entries = Object.entries(currentFiles).filter(
    ([, c]) => c && c.trim().length > 0,
  );
  if (entries.length === 0 || !query.trim()) return [];

  const model = googleProvider.embedding(EMBEDDING_MODEL_ID);
  const { embedding: qVec } = await embed({
    model,
    value: query.trim(),
  });
  const values = entries.map(
    ([path, content]) => `${path}\n${content.slice(0, prefixLen)}`,
  );

  const { embeddings } = await embedMany({
    model,
    values,
    maxParallelCalls: 4,
  });

  const scored: RelevantFile[] = entries.map(([path, content], i) => {
    const emb = embeddings[i];
    const score = cosineSimilarity(qVec, emb);
    return { path, content, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}

function findRelevantLexical(
  query: string,
  currentFiles: Record<string, string>,
  topK: number,
  prefixLen: number,
): RelevantFile[] {
  const entries = Object.entries(currentFiles).filter(
    ([, c]) => c && c.trim().length > 0,
  );
  if (entries.length === 0) return [];

  const q = query.trim();
  const scored: RelevantFile[] = entries.map(([path, content]) => {
    const slice = content.slice(0, prefixLen);
    const score = q ? scoreLexical(q, path, slice) : 0;
    return { path, content, score };
  });

  if (q) {
    scored.sort((a, b) => b.score - a.score);
    const positive = scored.filter((s) => s.score > 0);
    const picked = positive.length ? positive : scored;
    return picked.slice(0, topK);
  }

  // No query text — light bias toward app entrypoints
  scored.sort((a, b) => {
    const rank = (p: string) =>
      /^(app\/|src\/|components\/)/.test(p) ? 1 : 0;
    return rank(b.path) - rank(a.path) || a.path.localeCompare(b.path);
  });
  return scored.slice(0, topK);
}

/**
 * Retrieves the top-K project files for the user query.
 * Uses **Gemini embeddings** when a Gemini key is set (`GOOGLE_GENERATIVE_AI_API_KEY` or `GEMINI_API_KEY`); otherwise **lexical** scoring (no extra keys).
 */
export const contextAgent = {
  async findRelevant(
    query: string,
    currentFiles: Record<string, string>,
    options?: FindRelevantOptions,
  ): Promise<RelevantFile[]> {
    const topK = options?.topK ?? DEFAULT_TOP_K;
    const prefixLen = options?.contentPrefixLen ?? DEFAULT_PREFIX;
    const strategy = options?.strategy ?? "auto";

    if (strategy === "auto" && canUseGoogleEmbeddings()) {
      try {
        return await findRelevantWithEmbeddings(
          query,
          currentFiles,
          topK,
          prefixLen,
        );
      } catch {
        // Fall back if embedding API fails (quota, network, etc.)
      }
    }

    return findRelevantLexical(query, currentFiles, topK, prefixLen);
  },
};
