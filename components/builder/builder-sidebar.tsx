"use client";

import { useBuilderStore } from "@/lib/stores/builder-store";

import { BuilderExplorer } from "./builder-explorer";
import { BuilderExtensionsPanel } from "./builder-extensions-panel";
import { BuilderGitPanel } from "./builder-git-panel";
import { BuilderSearchPanel } from "./builder-search-panel";

export function BuilderSidebar() {
  const activity = useBuilderStore((s) => s.activity);

  switch (activity) {
    case "search":
      return <BuilderSearchPanel />;
    case "git":
      return <BuilderGitPanel />;
    case "extensions":
      return <BuilderExtensionsPanel />;
    case "explorer":
    case "ai":
    default:
      return <BuilderExplorer />;
  }
}
