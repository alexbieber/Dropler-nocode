export interface ParsedApp {
  files: Record<string, string>;
  description?: string;
  dependencies?: string[];
}

export function parseAIResponse(raw: string): ParsedApp {
  const clean = raw
    .replace(/^```json\s*/m, "")
    .replace(/^```\s*/m, "")
    .replace(/```\s*$/m, "")
    .trim();

  try {
    const parsed = JSON.parse(clean) as ParsedApp;
    if (!parsed.files || typeof parsed.files !== "object") {
      throw new Error("Invalid shape");
    }
    return parsed;
  } catch {
    const match = clean.match(/\{[\s\S]*\}/);
    if (match) {
      const parsed = JSON.parse(match[0]) as ParsedApp;
      if (!parsed.files || typeof parsed.files !== "object") {
        throw new Error("No files in AI response");
      }
      return parsed;
    }
    throw new Error("No JSON in AI response");
  }
}
