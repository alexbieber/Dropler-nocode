import { generateId } from "ai";
import type { UIMessage } from "ai";

export type TrimMessagesOptions = {
  /** Full user↔assistant exchanges to keep after trimming (default 20). */
  maxTurns?: number;
  /** Max length of the synthetic summary of dropped history. */
  maxSummaryChars?: number;
};

function textFromMessage(m: UIMessage): string {
  return m.parts
    .filter(
      (p): p is { type: "text"; text: string } =>
        p.type === "text" && "text" in p,
    )
    .map((p) => p.text)
    .join("");
}

/**
 * Groups sequential messages into "turns" for trimming.
 * A turn usually starts with `user` and may include the following `assistant` (and tool parts).
 * `system` messages are kept as single-message turns (e.g. injected summaries).
 */
function intoTurns(messages: UIMessage[]): UIMessage[][] {
  const turns: UIMessage[][] = [];
  let current: UIMessage[] = [];

  for (const m of messages) {
    if (m.role === "system") {
      if (current.length) turns.push(current);
      turns.push([m]);
      current = [];
      continue;
    }
    if (m.role === "user") {
      if (current.length) turns.push(current);
      current = [m];
    } else {
      if (!current.length) current = [m];
      else current.push(m);
    }
  }
  if (current.length) turns.push(current);
  return turns;
}

/**
 * Limits chat history for `/api/generate`: keeps the last `maxTurns` exchanges and
 * replaces older turns with a single **system** message (paragraph summary) so the
 * client stays stateless without unbounded context growth.
 */
export function trimMessages(
  messages: UIMessage[],
  options?: TrimMessagesOptions,
): UIMessage[] {
  const maxTurns = options?.maxTurns ?? 20;
  const maxSummaryChars = options?.maxSummaryChars ?? 1800;

  if (messages.length === 0) return messages;

  const turns = intoTurns(messages);

  const nonSystemTurns = turns.filter((t) => t[0]?.role !== "system");
  if (nonSystemTurns.length <= maxTurns) return messages;

  const keep = nonSystemTurns.slice(-maxTurns);
  const drop = nonSystemTurns.slice(0, nonSystemTurns.length - maxTurns);

  const leadingSystem = turns.filter((t) => t[0]?.role === "system").flat();

  const droppedText = drop
    .flat()
    .map((m) => {
      const label =
        m.role === "user"
          ? "User"
          : m.role === "assistant"
            ? "Assistant"
            : "System";
      const text = textFromMessage(m).trim();
      return text ? `${label}: ${text}` : "";
    })
    .filter(Boolean)
    .join("\n");

  const summaryBody =
    droppedText.length > maxSummaryChars
      ? `${droppedText.slice(0, maxSummaryChars)}…`
      : droppedText;

  const summaryMessage: UIMessage = {
    id: `dropler-summary-${generateId()}`,
    role: "system",
    parts: [
      {
        type: "text",
        text: `Earlier conversation (${drop.length} turn(s) summarized): ${summaryBody}`,
      },
    ],
  };

  return [...leadingSystem, summaryMessage, ...keep.flat()];
}
