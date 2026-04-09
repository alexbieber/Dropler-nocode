"use client";

import {
  SandpackPreview,
  SandpackProvider,
} from "@codesandbox/sandpack-react";
import { useMemo } from "react";

import { useBuilderStore } from "@/lib/stores/builder-store";

function normalizeSandpackFiles(
  files: Record<string, string>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [path, code] of Object.entries(files)) {
    const key = path.startsWith("/") ? path : `/${path}`;
    out[key] = code;
  }
  return Object.keys(out).length > 0 ? out : { "/App.tsx": `export default function App() {\n  return <div className="p-4 text-white">Add files via AI</div>;\n}\n` };
}

export function WebPreview() {
  const fileContents = useBuilderStore((s) => s.fileContents);
  const files = useMemo(() => normalizeSandpackFiles(fileContents), [fileContents]);

  return (
    <SandpackProvider
      template="react-ts"
      files={files}
      theme="dark"
      options={{ externalResources: ["https://cdn.tailwindcss.com"] }}
    >
      <div className="flex h-full min-h-0 flex-col">
        <SandpackPreview
          className="min-h-0 flex-1"
          showOpenInCodeSandbox={false}
        />
      </div>
    </SandpackProvider>
  );
}
