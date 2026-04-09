"use client";

import { Cloud, Play, Search, Settings } from "lucide-react";

import { useBuilderStore } from "@/lib/stores/builder-store";

const menus = [
  "File",
  "Edit",
  "Selection",
  "View",
  "Go",
  "Run",
  "Terminal",
  "Help",
] as const;

export function BuilderTopNav() {
  const searchQuery = useBuilderStore((s) => s.searchQuery);
  const setSearchQuery = useBuilderStore((s) => s.setSearchQuery);
  const flash = useBuilderStore((s) => s.flashStatus);
  const refreshPreview = useBuilderStore((s) => s.refreshPreview);
  const openPreviewExternal = useBuilderStore((s) => s.openPreviewExternal);
  const openAiAssistant = useBuilderStore((s) => s.openAiAssistant);
  const navMenuSelection = useBuilderStore((s) => s.navMenuSelection);
  const selectNavMenu = useBuilderStore((s) => s.selectNavMenu);

  return (
    <header
      className="z-50 flex h-12 w-full shrink-0 items-center justify-between px-4 shadow-[var(--shadow-inset-nav)]"
      style={{ backgroundColor: "#131313" }}
    >
      <div className="flex h-full items-center gap-6">
        <span className="text-xl font-black tracking-tighter text-[#1172e2]">
          Dropler
        </span>
        <nav className="hidden h-full items-center text-sm tracking-tight md:flex">
          {menus.map((label) => {
            const active = navMenuSelection === label;
            return (
              <button
                key={label}
                type="button"
                onClick={() => selectNavMenu(label)}
                className={
                  active
                    ? "flex h-full items-center border-b-2 border-[#1172e2] px-3 text-white"
                    : "flex h-full cursor-pointer items-center px-3 text-on-surface-variant transition-colors duration-200 hover:bg-[#1e1e1e] hover:text-white"
                }
              >
                {label}
              </button>
            );
          })}
        </nav>
      </div>
      <div className="flex items-center gap-3">
        <div className="hidden items-center gap-2 rounded-lg border border-white/5 bg-surface-container-lowest px-3 py-1 md:flex md:w-64">
          <Search
            className="size-4 shrink-0 text-on-surface-variant"
            strokeWidth={2}
            aria-hidden
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search files..."
            className="w-full border-none bg-transparent text-xs text-on-surface placeholder:text-outline/50 focus:ring-0"
            aria-label="Search files"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openPreviewExternal}
            className="text-secondary transition-opacity hover:opacity-80"
            aria-label="Open preview externally"
            title="Open Expo Snack externally"
          >
            <Cloud className="size-5" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={refreshPreview}
            className="text-on-surface-variant transition-opacity hover:opacity-80"
            aria-label="Refresh preview"
            title="Refresh preview"
          >
            <Play className="size-5" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={openAiAssistant}
            className="text-on-surface-variant transition-opacity hover:opacity-80"
            aria-label="Open AI panel"
            title="Open AI panel"
          >
            <Settings className="size-5" strokeWidth={2} />
          </button>
        </div>
      </div>
    </header>
  );
}
