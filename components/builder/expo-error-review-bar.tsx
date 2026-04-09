"use client";

import { useState } from "react";

import { streamDroplerAgents } from "@/lib/agents-client";
import { useBuilderStore } from "@/lib/stores/builder-store";

export function ExpoErrorReviewBar() {
  const fileContents = useBuilderStore((s) => s.fileContents);
  const setFiles = useBuilderStore((s) => s.setFiles);
  const aiProvider = useBuilderStore((s) => s.aiProvider);
  const mode = useBuilderStore((s) => s.mode);
  const flashStatus = useBuilderStore((s) => s.flashStatus);

  const [expoError, setExpoError] = useState("");
  const [busy, setBusy] = useState(false);
  const [stepLines, setStepLines] = useState<string[]>([]);

  const runReview = async () => {
    const err = expoError.trim();
    if (!err || busy) return;
    setBusy(true);
    setStepLines([]);
    try {
      const out = await streamDroplerAgents(
        {
          expoError: err,
          files: fileContents,
          aiProvider,
          mode,
        },
        (s) => {
          setStepLines((prev) => [
            ...prev,
            `${s.tool}${s.path ? ` · ${s.path}` : ""} (#${s.step})`,
          ]);
        },
      );
      if (out.kind === "review" && out.lastError) {
        flashStatus("⚠ Reviewer could not parse JSON — check API response");
      } else {
        flashStatus(
          out.kind === "review"
            ? `✓ Expo error review (${out.attempts} attempt(s))`
            : `✓ Agent pipeline (${out.stepCount} step(s))`,
        );
      }
      setFiles(out.files);
      setExpoError("");
    } catch (e) {
      flashStatus(`✗ ${e instanceof Error ? e.message : "Request failed"}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="shrink-0 border-b border-white/5 bg-[#0a0a0a] px-2 py-1.5">
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
            Expo / Metro error (reviewer)
          </span>
          <textarea
            value={expoError}
            onChange={(e) => setExpoError(e.target.value)}
            placeholder="Paste red box or terminal stack trace, then Fix"
            rows={2}
            className="min-h-[2.5rem] resize-y rounded-lg border border-white/10 bg-zinc-950 px-2 py-1 font-mono text-[10px] text-zinc-300 outline-none placeholder:text-zinc-600 focus:border-orange-500/40"
          />
        </label>
        <button
          type="button"
          disabled={busy || !expoError.trim()}
          onClick={() => void runReview()}
          className="shrink-0 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-500 disabled:opacity-40"
        >
          {busy ? "Fixing…" : "Fix with reviewer"}
        </button>
      </div>
      {stepLines.length > 0 && (
        <ul className="mt-2 max-h-24 overflow-y-auto font-mono text-[10px] leading-relaxed text-zinc-500">
          {stepLines.map((line, i) => (
            <li key={`${i}-${line.slice(0, 24)}`}>{line}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
