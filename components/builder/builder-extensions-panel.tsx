"use client";

import { Puzzle } from "lucide-react";

export function BuilderExtensionsPanel() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 border-r border-white/5 bg-surface-container-low p-6 text-center">
      <Puzzle className="size-10 text-on-surface-variant opacity-40" strokeWidth={1.5} />
      <p className="text-xs text-on-surface-variant">Extensions marketplace</p>
      <p className="text-[11px] text-outline">Coming soon</p>
    </div>
  );
}
