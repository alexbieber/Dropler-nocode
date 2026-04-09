/**
 * Cheap relevance filter for agent prompts (no embeddings).
 * Prefer paths/snippets that match the query — stack traces are handled via token overlap.
 */
export function selectRelevantFiles(
  files: Record<string, string>,
  query: string,
  maxFiles = 6,
): Record<string, string> {
  const q = query.toLowerCase();
  const tokens = Array.from(
    new Set(
      q
        .split(/[^a-z0-9_/$.-]+/g)
        .filter((t) => t.length > 2),
    ),
  ).slice(0, 48);

  const scored = Object.entries(files).map(([path, content]) => {
    const pl = path.toLowerCase();
    const cl = content.toLowerCase();
    let score = content.length < 3000 ? 2 : 0;
    if (q && pl.includes(q)) score += 10;
    if (q && cl.includes(q)) score += 5;
    for (const t of tokens) {
      if (pl.includes(t)) score += 4;
      if (cl.includes(t)) score += 2;
    }
    return { path, content, score };
  });

  return Object.fromEntries(
    scored
      .sort((a, b) => b.score - a.score)
      .slice(0, maxFiles)
      .map((f) => [f.path, f.content]),
  );
}
