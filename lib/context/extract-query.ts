import type { UIMessage } from "ai";

function textFromUIMessage(m: UIMessage): string {
  return m.parts
    .filter(
      (p): p is { type: "text"; text: string } =>
        p.type === "text" && "text" in p,
    )
    .map((p) => p.text)
    .join("");
}

/** Latest user turn text — used as the retrieval query. */
export function getLastUserQuery(messages: UIMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role === "user") {
      const t = textFromUIMessage(m).trim();
      if (t) return t;
    }
  }
  return "";
}

/** Text prompt or a default when the user only attached images. */
export function getLastUserPromptForOrchestrator(messages: UIMessage[]): string {
  const text = getLastUserQuery(messages);
  if (text) return text;
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role !== "user") continue;
    if (m.parts.some((p) => p.type === "file")) {
      return "Use the attached image(s) as visual reference and implement in the selected stack.";
    }
  }
  return "";
}

/** True if the latest user message includes file parts (e.g. vision upload). */
export function lastUserMessageHasFiles(messages: UIMessage[]): boolean {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role === "user") {
      return m.parts.some((p) => p.type === "file");
    }
  }
  return false;
}
