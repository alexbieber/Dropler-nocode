"use client";

import { cn } from "@/lib/utils";
import { useBuilderStore } from "@/lib/stores/builder-store";

const panels = [
  { id: "terminal" as const, label: "Terminal" },
  { id: "output" as const, label: "Output" },
  { id: "debug" as const, label: "Debug Console" },
];

export function BuilderTerminal() {
  const panel = useBuilderStore((s) => s.terminalPanel);
  const setPanel = useBuilderStore((s) => s.setTerminalPanel);

  return (
    <div className="flex h-48 shrink-0 flex-col border-t border-white/5 bg-surface-container-lowest">
      <div className="flex h-8 items-center gap-6 bg-surface-container-low px-4 font-mono text-[11px]">
        {panels.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => setPanel(id)}
            className={cn(
              "flex h-full cursor-pointer items-center px-2 transition-colors",
              panel === id
                ? "border-b-2 border-primary font-bold text-white"
                : "text-outline hover:text-white",
            )}
          >
            {label}
          </button>
        ))}
        <span className="ml-auto text-secondary">Environment: Node 22</span>
      </div>
      <div className="flex-1 space-y-1 overflow-y-auto p-4 font-mono text-[12px] text-on-surface-variant/80">
        <div className="mb-2 rounded border border-white/10 bg-black/20 px-2 py-1 text-[11px] text-zinc-400">
          Embedded terminal is a visual panel only. Use the real terminal for running commands.
        </div>
        {panel === "terminal" && (
          <>
            <div className="flex gap-2">
              <span className="font-bold text-secondary">➜</span>
              <span className="font-bold text-primary">dropler</span>
              <span className="text-on-surface">
                git:(<span className="text-error">main</span>) ✗ npm run dev
              </span>
            </div>
            <div className="text-outline">&gt; dropler@0.1.0 dev</div>
            <div className="text-outline">&gt; next dev</div>
            <div className="text-secondary">▲ Next.js ready</div>
            <div className="text-on-surface-variant">Local: http://localhost:3000</div>
            <div className="mt-2 flex animate-pulse gap-2">
              <span className="font-bold text-secondary">➜</span>
              <span className="inline-block h-4 w-2 bg-on-surface-variant" />
            </div>
          </>
        )}
        {panel === "output" && (
          <div className="text-on-surface-variant">
            <p className="text-secondary">Build finished successfully.</p>
            <p className="mt-2 text-outline">No compiler output.</p>
          </div>
        )}
        {panel === "debug" && (
          <div className="text-on-surface-variant">
            <p className="text-outline">No breakpoints hit.</p>
            <p className="mt-2 text-xs">Attach a debugger to populate this panel.</p>
          </div>
        )}
      </div>
    </div>
  );
}
