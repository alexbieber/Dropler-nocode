"use client";

import { FileText, Search } from "lucide-react";
import { useMemo } from "react";

import { useBuilderStore } from "@/lib/stores/builder-store";

export function BuilderSearchPanel() {
  const q = useBuilderStore((s) => s.searchQuery);
  const setQ = useBuilderStore((s) => s.setSearchQuery);
  const fileContents = useBuilderStore((s) => s.fileContents);
  const openFile = useBuilderStore((s) => s.openFileTab);
  const flash = useBuilderStore((s) => s.flashStatus);

  const fileKeys = useMemo(() => Object.keys(fileContents), [fileContents]);

  const filtered = fileKeys.filter((f) =>
    f.toLowerCase().includes(q.trim().toLowerCase()),
  );

  return (
    <div className="flex h-full flex-col border-r border-white/5 bg-surface-container-low">
      <div className="border-b border-white/5 p-4">
        <label className="mb-2 block text-[11px] font-bold uppercase tracking-widest text-on-surface-variant">
          Search
        </label>
        <div className="flex items-center gap-2 rounded-lg border border-white/5 bg-surface-container-lowest px-3 py-2">
          <Search className="size-4 shrink-0 text-on-surface-variant" strokeWidth={2} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filter files…"
            className="w-full border-none bg-transparent text-xs text-on-surface placeholder:text-outline/50 focus:ring-0"
            autoFocus
          />
        </div>
      </div>
      <div className="flex-1 space-y-1 overflow-y-auto p-2">
        {filtered.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => {
              openFile(name);
              flash(`Opened ${name}`);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs text-on-surface hover:bg-white/5"
          >
            <FileText className="size-4 shrink-0 text-primary" strokeWidth={2} />
            {name}
          </button>
        ))}
        {filtered.length === 0 && (
          <p className="px-2 py-4 text-center text-xs text-on-surface-variant">
            No files match.
          </p>
        )}
      </div>
    </div>
  );
}
