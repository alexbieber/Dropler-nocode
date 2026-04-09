import type { RelevantFile } from "./context-agent";

export type BuildFileContextOptions = {
  maxContextChars?: number;
  maxCharsPerFile?: number;
};

const DEFAULT_MAX_CONTEXT = 14_000;
const DEFAULT_MAX_PER_FILE = 4_000;

/**
 * Second text block appended server-side to the **last user message** so the model sees
 * the user intent and real project code in the same turn (Context agent output).
 */
export function buildFileContext(
  relevantFiles: RelevantFile[],
  options?: BuildFileContextOptions,
): string {
  if (!relevantFiles.length) return "";

  const maxContext = options?.maxContextChars ?? DEFAULT_MAX_CONTEXT;
  const maxPerFile = options?.maxCharsPerFile ?? DEFAULT_MAX_PER_FILE;

  const header = `## Relevant project files (retrieved for this request)
Prefer editing these paths over inventing new modules. Match existing navigation, styling, and state patterns.

`;

  const blocks: string[] = [];
  let used = header.length;

  for (const { path, content } of relevantFiles) {
    const snippet =
      content.length > maxPerFile
        ? `${content.slice(0, maxPerFile)}\n\n… (truncated)`
        : content;
    const block = `### ${path}\n\`\`\`\n${snippet}\n\`\`\`\n\n`;
    if (used + block.length > maxContext) break;
    blocks.push(block);
    used += block.length;
  }

  return header + blocks.join("");
}
