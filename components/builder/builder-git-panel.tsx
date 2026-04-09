"use client";

import { GitBranch } from "lucide-react";

export function BuilderGitPanel() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 border-r border-white/5 bg-surface-container-low p-6 text-center">
      <GitBranch className="size-10 text-on-surface-variant opacity-40" strokeWidth={1.5} />
      <p className="text-xs text-on-surface-variant">Git panel is read-only for now</p>
      <p className="text-[11px] text-outline">Use your terminal for commit/status in this project</p>
    </div>
  );
}
