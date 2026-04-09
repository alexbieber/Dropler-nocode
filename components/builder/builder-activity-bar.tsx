"use client";

import {
  Bot,
  Folder,
  GitBranch,
  Puzzle,
  Search,
  Settings,
  UserCircle,
} from "lucide-react";

import type { ActivityId } from "@/lib/stores/builder-store";
import { useBuilderStore } from "@/lib/stores/builder-store";

const primaryItems: {
  id: ActivityId;
  Icon: typeof Folder;
  label: string;
}[] = [
  { id: "explorer", Icon: Folder, label: "Explorer" },
  { id: "search", Icon: Search, label: "Search" },
  { id: "git", Icon: GitBranch, label: "Source control" },
  { id: "extensions", Icon: Puzzle, label: "Extensions" },
  { id: "ai", Icon: Bot, label: "AI" },
];

export function BuilderActivityBar() {
  const activity = useBuilderStore((s) => s.activity);
  const setActivity = useBuilderStore((s) => s.setActivity);
  const flash = useBuilderStore((s) => s.flashStatus);
  const openAiAssistant = useBuilderStore((s) => s.openAiAssistant);

  return (
    <aside
      className="flex w-16 shrink-0 flex-col items-center border-r border-white/5 bg-surface-container-lowest py-4"
      aria-label="Activity bar"
    >
      <div className="flex w-full flex-1 flex-col items-center gap-1">
        {primaryItems.map(({ id, Icon, label }) => {
          const active = activity === id;
          return (
            <button
              key={id}
              type="button"
              title={label}
              aria-label={label}
              aria-current={active ? "true" : undefined}
              onClick={() => setActivity(id)}
              className={
                active
                  ? "flex w-full cursor-pointer justify-center border-l-2 border-[#1172e2] bg-[#1172e2]/10 py-3 text-[#1172e2] transition-all duration-300"
                  : "flex w-full cursor-pointer justify-center py-3 text-outline transition-all duration-300 hover:bg-white/5 hover:text-white"
              }
            >
              <Icon className="size-5" strokeWidth={2} />
            </button>
          );
        })}
      </div>
      <div className="flex w-full flex-col items-center gap-1 pt-4">
        <button
          type="button"
          title="Account"
          onClick={() => flash("Local workspace mode (no account connected)")}
          className="flex w-full cursor-pointer justify-center py-2 text-outline transition-all hover:bg-white/5 hover:text-white"
        >
          <UserCircle className="size-5" strokeWidth={2} />
        </button>
        <button
          type="button"
          title="AI assistant"
          onClick={openAiAssistant}
          className="flex w-full cursor-pointer justify-center py-2 text-outline transition-all hover:bg-white/5 hover:text-white"
        >
          <Settings className="size-5" strokeWidth={2} />
        </button>
      </div>
    </aside>
  );
}
