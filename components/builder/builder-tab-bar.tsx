"use client";

import { FileText, X } from "lucide-react";

import { useBuilderStore } from "@/lib/stores/builder-store";

import { cn } from "@/lib/utils";

function tabIconClass(name: string, active: boolean) {
  if (!active) return "text-on-surface-variant";
  if (name.endsWith(".json")) return "text-secondary";
  return "text-primary";
}

export function BuilderTabBar() {
  const openTabs = useBuilderStore((s) => s.openTabs);
  const activeTab = useBuilderStore((s) => s.activeTab);
  const selectTab = useBuilderStore((s) => s.selectTab);
  const closeTab = useBuilderStore((s) => s.closeTab);

  return (
    <div
      className="no-scrollbar flex h-9 shrink-0 items-center overflow-x-auto bg-surface-container-low"
      role="tablist"
      aria-label="Open editors"
    >
      {openTabs.map((tab) => {
        const active = activeTab === tab;
        return (
          <div
            key={tab}
            className={
              active
                ? "flex h-full min-w-[140px] shrink-0 items-stretch border-r border-white/5 bg-surface-container-lowest border-t-2 border-t-primary"
                : "flex h-full min-w-[140px] shrink-0 items-stretch border-r border-white/5 hover:bg-white/5"
            }
          >
            <button
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => selectTab(tab)}
              className="flex min-w-0 flex-1 items-center gap-3 px-3 text-left"
            >
              <FileText
                className={cn("size-4 shrink-0", tabIconClass(tab, active))}
                strokeWidth={2}
              />
              <span
                className={
                  active
                    ? "truncate text-xs text-on-surface"
                    : "truncate text-xs text-on-surface-variant"
                }
              >
                {tab}
              </span>
            </button>
            <button
              type="button"
              onClick={() => closeTab(tab)}
              className={
                active
                  ? "shrink-0 px-2 text-on-surface-variant hover:text-white"
                  : "shrink-0 px-2 text-on-surface-variant opacity-0 hover:opacity-100"
              }
              aria-label={`Close ${tab}`}
            >
              <X className="size-3.5" strokeWidth={2} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
