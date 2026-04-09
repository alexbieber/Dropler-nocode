"use client";

import {
  ChevronDown,
  ChevronRight,
  FileJson,
  FileText,
  MoreHorizontal,
} from "lucide-react";
import { useState } from "react";

import { useBuilderStore } from "@/lib/stores/builder-store";
import { cn } from "@/lib/utils";

function fileIcon(path: string) {
  if (path.endsWith(".json")) return "json";
  return "tsx";
}

function groupByFolder(files: string[]) {
  const groups: Record<string, string[]> = {};
  for (const path of files) {
    const parts = path.split("/");
    const folder = parts.length > 1 ? parts.slice(0, -1).join("/") : "";
    if (!groups[folder]) groups[folder] = [];
    groups[folder].push(path);
  }
  return groups;
}

export function BuilderExplorer() {
  const activeTab = useBuilderStore((s) => s.activeTab);
  const fileContents = useBuilderStore((s) => s.fileContents);
  const openFileTab = useBuilderStore((s) => s.openFileTab);
  const flash = useBuilderStore((s) => s.flashStatus);

  const [open, setOpen] = useState(true);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const allPaths = Object.keys(fileContents).sort();
  const groups = groupByFolder(allPaths);

  return (
    <div className="flex h-full flex-col border-r border-white/5 bg-surface-container-low">
      <div className="flex items-center justify-between p-4">
        <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
          Explorer
        </span>
        <button
          type="button"
          onClick={() => flash("Explorer actions")}
          className="text-on-surface-variant hover:text-on-surface"
          aria-label="Explorer actions"
        >
          <MoreHorizontal className="size-4" strokeWidth={2} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-4">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="flex w-full items-center gap-2 rounded px-2 py-1 hover:bg-white/5"
        >
          {open ? (
            <ChevronDown
              className="size-4 shrink-0 text-on-surface-variant"
              strokeWidth={2}
            />
          ) : (
            <ChevronRight
              className="size-4 shrink-0 text-on-surface-variant"
              strokeWidth={2}
            />
          )}
          <span className="text-xs font-medium text-on-surface">project</span>
        </button>

        {open && (
          <div className="mt-1 space-y-1 pl-2">
            {Object.entries(groups)
              .sort(([a], [b]) => {
                if (a === "") return -1;
                if (b === "") return 1;
                return a.localeCompare(b);
              })
              .map(([folder, paths]) => (
                <div key={folder || "__root__"}>
                  {folder ? (
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsed((c) => ({ ...c, [folder]: !c[folder] }))
                      }
                      className="flex w-full items-center gap-2 rounded px-2 py-1 hover:bg-white/5"
                    >
                      {collapsed[folder] ? (
                        <ChevronRight
                          className="size-3.5 text-on-surface-variant"
                          strokeWidth={2}
                        />
                      ) : (
                        <ChevronDown
                          className="size-3.5 text-on-surface-variant"
                          strokeWidth={2}
                        />
                      )}
                      <span className="text-xs text-on-surface-variant">
                        {folder}
                      </span>
                    </button>
                  ) : null}

                  {!collapsed[folder] && (
                    <div className={cn("space-y-0.5", folder ? "pl-4" : "pl-1")}>
                      {paths.map((path) => {
                        const name = path.split("/").pop()!;
                        const icon = fileIcon(path);
                        return (
                          <button
                            key={path}
                            type="button"
                            onClick={() => openFileTab(path)}
                            className={cn(
                              "flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs transition-colors",
                              activeTab === path
                                ? "bg-primary/10 text-primary"
                                : "text-on-surface-variant hover:bg-white/5",
                            )}
                          >
                            {icon === "json" ? (
                              <FileJson
                                className="size-4 shrink-0 text-secondary"
                                strokeWidth={2}
                              />
                            ) : (
                              <FileText className="size-4 shrink-0" strokeWidth={2} />
                            )}
                            {name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}
