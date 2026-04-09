"use client";

import { useBuilderStore } from "@/lib/stores/builder-store";

export function BuilderStatusBanner() {
  const message = useBuilderStore((s) => s.statusMessage);
  if (!message) return null;
  return (
    <div
      className="shrink-0 border-b border-white/5 bg-primary-container/20 px-4 py-1.5 text-center text-xs text-on-primary-container"
      role="status"
    >
      {message}
    </div>
  );
}
