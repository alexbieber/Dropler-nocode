"use client";

import {
  AlertTriangle,
  Bell,
  GitBranch,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";

import { useBuilderStore } from "@/lib/stores/builder-store";

export function BuilderStatusBar() {
  const flash = useBuilderStore((s) => s.flashStatus);
  const aiChatStreaming = useBuilderStore((s) => s.aiChatStreaming);
  const refreshPreview = useBuilderStore((s) => s.refreshPreview);
  const activeTab = useBuilderStore((s) => s.activeTab);

  const languageLabel = activeTab.endsWith(".json")
    ? "JSON"
    : activeTab.endsWith(".md")
      ? "Markdown"
      : activeTab.endsWith(".css")
        ? "CSS"
        : "TypeScript JSX";

  return (
    <footer
      className="z-50 flex h-7 w-full shrink-0 items-center justify-between border-t border-white/5 bg-surface-container-lowest px-3 font-mono text-[11px] text-outline"
      aria-label="Status bar"
    >
      <div className="flex h-full items-center gap-4">
        {aiChatStreaming && (
          <span
            className="flex h-full items-center gap-1.5 border-r border-white/10 pr-3 text-primary"
            title="Dropler AI is generating"
          >
            <Loader2 className="size-3.5 shrink-0 animate-spin" strokeWidth={2} />
            <span className="animate-pulse font-semibold text-white">
              Dropler AI
            </span>
          </span>
        )}
        <button
          type="button"
          onClick={() => flash("Git branch: main*")}
          className="flex h-full cursor-pointer items-center gap-1 bg-primary px-2 text-white transition-colors duration-200 hover:brightness-110"
        >
          <GitBranch className="size-3.5" strokeWidth={2} />
          <span>main*</span>
        </button>
        <button
          type="button"
          onClick={refreshPreview}
          className="flex h-full items-center gap-1 px-2 hover:bg-[#1172e2] hover:text-white"
          title="Refresh preview"
        >
          <RefreshCw className="size-3.5" strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={() => flash("Problems: 0 errors, 0 warnings")}
          className="flex h-full items-center gap-1 px-2 hover:bg-[#1172e2] hover:text-white"
        >
          <X className="size-3.5" strokeWidth={2} />
          <span>0</span>
          <AlertTriangle className="size-3.5" strokeWidth={2} />
          <span>0</span>
        </button>
      </div>
      <div className="flex h-full items-center gap-4">
        <button
          type="button"
          onClick={() => flash("Editor indentation: 2 spaces")}
          className="flex h-full cursor-pointer items-center px-2 hover:bg-[#1172e2] hover:text-white"
        >
          Spaces: 2
        </button>
        <button
          type="button"
          onClick={() => flash("Encoding: UTF-8")}
          className="flex h-full cursor-pointer items-center px-2 hover:bg-[#1172e2] hover:text-white"
        >
          UTF-8
        </button>
        <button
          type="button"
          onClick={() => flash(`Active file: ${activeTab}`)}
          className="flex h-full cursor-pointer items-center px-2 hover:bg-[#1172e2] hover:text-white"
        >
          {languageLabel}
        </button>
        <button
          type="button"
          onClick={() => flash("No new notifications")}
          className="flex h-full items-center gap-1 px-2 hover:bg-[#1172e2] hover:text-white"
          aria-label="Notifications"
        >
          <Bell className="size-3.5" strokeWidth={2} />
        </button>
        <span className="border-l border-white/10 pl-2 font-bold text-white">
          v0.1.0
        </span>
      </div>
    </footer>
  );
}
