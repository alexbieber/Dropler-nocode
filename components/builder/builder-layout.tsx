"use client";

import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { useEffect } from "react";

import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useBuilderStore } from "@/lib/stores/builder-store";

import { BuilderActivityBar } from "./builder-activity-bar";
import { BuilderAiPanel } from "./builder-ai-panel";
import { BuilderPreviewPanel } from "./builder-preview-panel";
import { BuilderSidebar } from "./builder-sidebar";
import { BuilderStatusBar } from "./builder-status-bar";
import { BuilderStatusBanner } from "./builder-status-banner";
import { BuilderTabBar } from "./builder-tab-bar";
import { BuilderTerminal } from "./builder-terminal";
import { BuilderTopNav } from "./builder-top-nav";
import { EditorPanel } from "./editor-panel";

export function BuilderLayout() {
  const hasHydrated = useBuilderStore((s) => s.hasHydrated);
  const aiOpen = useBuilderStore((s) => s.aiPanelOpen);
  const openAiAssistant = useBuilderStore((s) => s.openAiAssistant);
  const setAiOpen = useBuilderStore((s) => s.setAiPanelOpen);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        openAiAssistant();
        requestAnimationFrame(() => {
          document.querySelector<HTMLTextAreaElement>("[data-ai-input]")?.focus();
        });
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [openAiAssistant]);

  if (!hasHydrated) {
    return <div className="h-[100dvh] w-full bg-surface" />;
  }

  return (
    <motion.div
      className="flex h-[100dvh] flex-col overflow-hidden bg-surface"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
    >
      <BuilderTopNav />
      <BuilderStatusBanner />

      <div className="flex min-h-0 flex-1">
        <BuilderActivityBar />

        <div className="flex min-w-0 flex-1 flex-col">
          <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
            <ResizablePanel defaultSize={20} minSize={14} className="min-w-0">
              <BuilderSidebar />
            </ResizablePanel>

            <ResizableHandle withHandle />

            <ResizablePanel defaultSize={50} minSize={32} className="min-w-0">
              <div className="relative flex h-full min-h-0 flex-col bg-surface-container-lowest">
                <BuilderTabBar />
                <div className="min-h-0 flex-1">
                  <EditorPanel />
                </div>
                <BuilderTerminal />
                <button
                  type="button"
                  onClick={() => (aiOpen ? setAiOpen(false) : openAiAssistant())}
                  className="absolute bottom-24 right-8 z-10 flex items-center gap-2 rounded-xl bg-gradient-to-br from-primary to-primary-container px-6 py-3 font-semibold text-on-primary-container shadow-[var(--shadow-float)] transition-transform hover:scale-105 active:scale-95"
                >
                  <Sparkles className="size-5" strokeWidth={2} />
                  <span className="text-sm">Dropler AI</span>
                </button>
              </div>
            </ResizablePanel>

            <ResizableHandle withHandle />

            <ResizablePanel defaultSize={30} minSize={22} className="min-w-0">
              <BuilderPreviewPanel />
            </ResizablePanel>
          </ResizablePanelGroup>
        </div>
      </div>

      <BuilderStatusBar />
      <BuilderAiPanel />
    </motion.div>
  );
}
