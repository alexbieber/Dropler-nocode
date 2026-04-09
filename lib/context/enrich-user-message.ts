import type { UIMessage } from "ai";

import type { RelevantFile } from "./context-agent";
import { buildFileContext } from "./build-file-context";

function findLastUserIndex(messages: UIMessage[]): number {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === "user") return i;
  }
  return -1;
}

/**
 * Server-side Case 3: append a **second text part** to the last user message with
 * `buildFileContext(relevantFiles)` so `streamText` sees prompt + snippets in one user turn.
 * Does not mutate the original array (returns a shallow copy with a cloned last user message).
 */
export function enrichLastUserMessageWithFileContext(
  messages: UIMessage[],
  relevantFiles: RelevantFile[],
): UIMessage[] {
  const ctx = buildFileContext(relevantFiles);
  if (!ctx.trim()) return messages;

  const idx = findLastUserIndex(messages);
  if (idx === -1) return messages;

  const last = messages[idx];
  if (last.role !== "user") return messages;

  const extra: UIMessage["parts"][number] = {
    type: "text",
    text: `\n\n---\n${ctx}`,
  };

  const enrichedUser: UIMessage = {
    ...last,
    parts: [...last.parts, extra],
  };

  return [...messages.slice(0, idx), enrichedUser, ...messages.slice(idx + 1)];
}
