"use client";

import dynamic from "next/dynamic";

import { ExpoErrorReviewBar } from "@/components/builder/expo-error-review-bar";
import { useBuilderStore } from "@/lib/stores/builder-store";

const ExpoPreview = dynamic(
  () => import("./expo-preview").then((m) => m.ExpoPreview),
  { ssr: false },
);
const WebPreview = dynamic(
  () => import("./web-preview").then((m) => m.WebPreview),
  { ssr: false },
);

export function BuilderPreviewPanel() {
  const mode = useBuilderStore((s) => s.mode);

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-[#0e0e0e]">
      {mode === "rn" && (
        <>
          <ExpoErrorReviewBar />
          <ExpoPreview />
        </>
      )}
      {mode === "web" && <WebPreview />}
      {mode === "3d" && (
        <div className="flex h-full items-center justify-center text-sm text-zinc-600">
          3D preview — coming in Phase 3
        </div>
      )}
    </div>
  );
}
