"use client";

import { Snack, type SnackDependencies, type SnackFiles } from "snack-sdk";
import { useEffect, useRef, useState } from "react";

import { useBuilderStore } from "@/lib/stores/builder-store";

const FALLBACK_EMBED_URL =
  "https://snack.expo.dev/embedded?platform=web&preview=true&theme=dark&supportedPlatforms=ios,android,web";

function toSnackFiles(files: Record<string, string>): SnackFiles {
  const out: SnackFiles = {};
  for (const [path, contents] of Object.entries(files)) {
    out[path] = { type: "CODE", contents };
  }

  // Snack web preview boots from App.js by default. Our generated RN apps are
  // often expo-router based (app/index.tsx), so provide an entry shim.
  const hasAppJs = "App.js" in out;
  const hasAppTsx = "App.tsx" in out;
  const hasRouterIndex = "app/index.tsx" in out;

  if (!hasAppJs) {
    if (hasAppTsx) {
      out["App.js"] = {
        type: "CODE",
        contents: "export { default } from './App';\n",
      };
    } else if (hasRouterIndex) {
      out["App.js"] = {
        type: "CODE",
        contents: "export { default } from './app/index';\n",
      };
    } else {
      out["App.js"] = {
        type: "CODE",
        contents:
          "import React from 'react';\nimport { View, Text } from 'react-native';\nexport default function App(){return <View style={{flex:1,justifyContent:'center',alignItems:'center'}}><Text>No App entry found</Text></View>;}\n",
      };
    }
  }

  return out;
}

function depsFromPackageJson(raw: string | undefined): SnackDependencies {
  if (!raw?.trim()) return {};
  try {
    const parsed = JSON.parse(raw) as {
      dependencies?: Record<string, string>;
    };
    const deps = parsed.dependencies ?? {};
    return Object.fromEntries(
      Object.entries(deps).map(([name, version]) => [name, { version }]),
    );
  } catch {
    return {};
  }
}

export function ExpoPreview() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const webPreviewRef = useRef<Window | null>(null);
  const snackRef = useRef<Snack | null>(null);
  const fileContents = useBuilderStore((s) => s.fileContents);
  const previewNonce = useBuilderStore((s) => s.previewNonce);
  const [syncing, setSyncing] = useState(true);
  const [viewMode, setViewMode] = useState<"preview" | "scan">("preview");
  const [snackUrl, setSnackUrl] = useState<string | undefined>(undefined);
  const [webPreviewURL, setWebPreviewURL] = useState<string | undefined>(
    undefined,
  );

  useEffect(() => {
    const snack = new Snack({
      online: true,
      files: toSnackFiles(fileContents),
      dependencies: depsFromPackageJson(fileContents["package.json"]),
      webPreviewRef,
      sdkVersion: "54.0.0",
    });
    snackRef.current = snack;

    const unsub = snack.addStateListener((state) => {
      setWebPreviewURL(state.webPreviewURL);
      setSnackUrl(state.url);
      setSyncing(false);
    });
    snack.sendCodeChanges();

    return () => {
      unsub();
      snack.setOnline(false);
      snackRef.current = null;
    };
  }, []);

  useEffect(() => {
    const snack = snackRef.current;
    if (!snack) return;
    setSyncing(true);
    snack.updateFiles(toSnackFiles(fileContents));
    snack.updateDependencies(depsFromPackageJson(fileContents["package.json"]));
    snack.sendCodeChanges();
  }, [fileContents]);

  useEffect(() => {
    const snack = snackRef.current;
    if (!snack) return;
    setSyncing(true);
    snack.reloadConnectedClients();
    snack.sendCodeChanges();
  }, [previewNonce]);

  const qrCodeUrl = snackUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(snackUrl)}`
    : null;

  return (
    <div className="relative h-full min-h-0 w-full flex-1">
      <div className="absolute left-2 top-2 z-10 inline-flex rounded-md border border-white/10 bg-black/60 p-0.5 text-[10px] backdrop-blur">
        <button
          type="button"
          onClick={() => setViewMode("preview")}
          className={`rounded px-2 py-1 ${viewMode === "preview" ? "bg-zinc-200 text-black" : "text-zinc-200 hover:bg-white/10"}`}
        >
          Preview
        </button>
        <button
          type="button"
          onClick={() => setViewMode("scan")}
          className={`rounded px-2 py-1 ${viewMode === "scan" ? "bg-zinc-200 text-black" : "text-zinc-200 hover:bg-white/10"}`}
        >
          Scan
        </button>
      </div>
      {syncing && (
        <div className="pointer-events-none absolute right-2 top-2 z-10 rounded-md bg-black/55 px-2 py-1 text-[10px] font-medium text-zinc-200 ring-1 ring-white/10">
          Syncing preview...
        </div>
      )}
      {viewMode === "scan" ? (
        <div className="flex h-full w-full items-center justify-center p-4">
          <div className="w-[220px] rounded-md border border-white/10 bg-black/60 p-3 text-[10px] text-zinc-200">
            <div className="mb-2 font-semibold text-zinc-100">Open on phone (Expo Go)</div>
            {qrCodeUrl ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrCodeUrl}
                  alt="Expo Go QR code"
                  className="h-[190px] w-[190px] rounded bg-white p-1"
                />
                <div className="mt-1 truncate text-[9px] text-zinc-400">{snackUrl}</div>
                <button
                  type="button"
                  onClick={() => {
                    if (!snackUrl) return;
                    void navigator.clipboard.writeText(snackUrl);
                  }}
                  className="mt-2 w-full rounded bg-zinc-800 px-2 py-1 text-[10px] text-zinc-100 hover:bg-zinc-700"
                >
                  Copy Expo link
                </button>
              </>
            ) : (
              <div className="rounded bg-zinc-900/60 px-2 py-1 text-zinc-400">
                Generating Expo share link...
              </div>
            )}
          </div>
        </div>
      ) : (
        <iframe
          ref={iframeRef}
          title="Expo Snack preview"
          src={webPreviewURL ?? FALLBACK_EMBED_URL}
          className="h-full min-h-0 w-full flex-1 border-none"
          allow="clipboard-read; clipboard-write; geolocation"
          loading="lazy"
          onLoad={() => {
            webPreviewRef.current = iframeRef.current?.contentWindow ?? null;
            const snack = snackRef.current;
            if (!snack) return;
            setSyncing(true);
            snack.sendCodeChanges();
          }}
        />
      )}
    </div>
  );
}
