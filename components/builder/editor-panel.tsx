"use client";

import dynamic from "next/dynamic";
import type { Monaco } from "@monaco-editor/react";
import type { editor } from "monaco-editor";
import { useMemo } from "react";

import { useBuilderStore } from "@/lib/stores/builder-store";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-sm text-on-surface-variant">
      Loading editor…
    </div>
  ),
});

function handleEditorMount(
  _ed: editor.IStandaloneCodeEditor,
  monaco: Monaco,
) {
  monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
    noSemanticValidation: true,
    noSuggestionDiagnostics: true,
  });
  monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
    noSemanticValidation: true,
    noSuggestionDiagnostics: true,
  });
}

export function EditorPanel() {
  const activeTab = useBuilderStore((s) => s.activeTab);
  const setFileContent = useBuilderStore((s) => s.setFileContent);
  const streamingFile = useBuilderStore((s) => s.streamingFile);

  const value = useBuilderStore((s) => {
    if (s.streamingFile?.path === s.activeTab) {
      return s.streamingFile.content;
    }
    return s.fileContents[s.activeTab] ?? "";
  });

  const isStreaming = streamingFile?.path === activeTab;

  const language = useMemo(() => {
    if (activeTab.endsWith(".json")) return "json";
    if (activeTab.endsWith(".css")) return "css";
    if (activeTab.endsWith(".md")) return "markdown";
    return "typescriptreact";
  }, [activeTab]);

  return (
    <div className="relative h-full w-full">
      {isStreaming && (
        <div className="absolute right-3 top-2 z-10 flex items-center gap-1.5 rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] font-semibold text-blue-400 ring-1 ring-blue-500/20">
          <span className="size-1.5 animate-pulse rounded-full bg-blue-400" />
          writing
        </div>
      )}
      <MonacoEditor
        key={activeTab}
        height="100%"
        language={language}
        value={value}
        onChange={(v) => {
          if (!isStreaming) setFileContent(activeTab, v ?? "");
        }}
        theme="vs-dark"
        onMount={handleEditorMount}
        options={{
          minimap: { enabled: false },
          fontSize: 13,
          fontFamily: "var(--font-jetbrains-mono), Menlo, Monaco, monospace",
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: 2,
          padding: { top: 16 },
          readOnly: isStreaming,
        }}
      />
    </div>
  );
}
