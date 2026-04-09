const STOP = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "to",
  "of",
  "in",
  "for",
  "on",
  "with",
  "is",
  "are",
  "be",
  "this",
  "that",
  "it",
  "at",
  "as",
  "by",
  "from",
  "add",
  "get",
  "use",
]);

function tokenize(s: string): Set<string> {
  const out = new Set<string>();
  const lower = s.toLowerCase();
  for (const raw of lower.split(/[^a-z0-9_/]+/)) {
    const t = raw.replace(/^\/+|\/+$/g, "");
    if (t.length < 2 || STOP.has(t)) continue;
    out.add(t);
  }
  return out;
}

export function scoreLexical(
  query: string,
  path: string,
  content: string,
): number {
  const qTokens = tokenize(query);
  if (qTokens.size === 0) return 0;

  const pathLower = path.toLowerCase();
  const pathSegs = new Set(
    pathLower.split(/[/_.-]+/).filter((s) => s.length > 1),
  );
  const contentSample = content.slice(0, 24_000);
  const cTokens = tokenize(contentSample);

  let score = 0;
  for (const q of qTokens) {
    if (pathLower.includes(q)) score += 4;
    if (pathSegs.has(q)) score += 3;
    if (cTokens.has(q)) score += 1.2;
  }
  return score;
}
