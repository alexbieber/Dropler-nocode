import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type ActivityId =
  | "explorer"
  | "search"
  | "git"
  | "extensions"
  | "ai";

export type BuilderMode = "rn" | "web" | "3d";

/** LLM backend for /api/generate */
export type AiProvider = "anthropic" | "google";

const CHAT_AGENT = `// Circuit Carbon UI from stitch/ — Dropler builder
// Next: useChat, Snack iframe, Sandpack

import { View, Text } from "react-native";

export function ChatAgent() {
  return (
    <View>
      <Text>Dropler AI</Text>
    </View>
  );
}
`;

const EDITOR_CORE = `import type { ReactNode } from "react";
import { View } from "react-native";

export function EditorCore({ children }: { children: ReactNode }) {
  return <View style={{ flex: 1 }}>{children}</View>;
}
`;

/**
 * Expo Snack resolves imports from `dependencies`. A minimal package.json
 * without `react` / `react-native` / `expo` causes: "Could not find dependency: 'react'".
 */
type SnackPackageJson = {
  name?: string;
  version?: string;
  private?: boolean;
  main?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

const SNACK_BASE_PACKAGE: SnackPackageJson = {
  name: "dropler",
  version: "1.0.0",
  private: true,
  main: "expo-router/entry",
  scripts: { start: "expo start" },
  dependencies: {
    expo: "~54.0.0",
    "expo-router": "~6.0.0",
    "expo-status-bar": "~3.0.0",
    react: "19.1.0",
    "react-dom": "19.1.0",
    "react-native": "0.81.0",
    "react-native-web": "^0.21.0",
    "react-native-safe-area-context": "^5.6.0",
    "react-native-screens": "^4.16.0",
    "@expo/vector-icons": "^14.0.0",
    "react-native-reanimated": "~4.1.1",
  },
};

function mergeDepRecords(
  base: Record<string, string>,
  ...layers: (Record<string, string> | undefined)[]
): Record<string, string> {
  let o = { ...base };
  for (const layer of layers) {
    if (layer) o = { ...o, ...layer };
  }
  return o;
}

function parsePackageJson(raw: string | undefined): Partial<SnackPackageJson> | null {
  if (!raw?.trim()) return null;
  try {
    return JSON.parse(raw) as Partial<SnackPackageJson>;
  } catch {
    return null;
  }
}

/** Merges prior + AI `package.json` on top of Snack-required deps (AI cannot strip `react`). */
function mergePackageJsonForSnack(
  previousFile: string | undefined,
  incomingFile: string | undefined,
): string {
  const prev = parsePackageJson(previousFile);
  const inc = parsePackageJson(incomingFile);

  const dependencies = mergeDepRecords(
    SNACK_BASE_PACKAGE.dependencies ?? {},
    prev?.dependencies,
    inc?.dependencies,
  );

  const devMerged = mergeDepRecords(
    {},
    prev?.devDependencies,
    inc?.devDependencies,
  );

  const out: SnackPackageJson = {
    name: inc?.name ?? prev?.name ?? SNACK_BASE_PACKAGE.name,
    version: inc?.version ?? prev?.version ?? SNACK_BASE_PACKAGE.version,
    private: inc?.private ?? prev?.private ?? SNACK_BASE_PACKAGE.private,
    main: inc?.main ?? prev?.main ?? SNACK_BASE_PACKAGE.main,
    scripts: {
      ...SNACK_BASE_PACKAGE.scripts,
      ...prev?.scripts,
      ...inc?.scripts,
    },
    dependencies,
  };

  if (Object.keys(devMerged).length > 0) {
    out.devDependencies = devMerged;
  }

  return JSON.stringify(out, null, 2);
}

const PACKAGE_JSON = mergePackageJsonForSnack(undefined, undefined);

const APP_JSON = `{
  "expo": {
    "name": "nexus-core",
    "slug": "nexus-core"
  }
}
`;

const INITIAL_FILES: Record<string, string> = {
  "ChatAgent.tsx": CHAT_AGENT,
  "EditorCore.tsx": EDITOR_CORE,
  "package.json": PACKAGE_JSON,
  "app.json": APP_JSON,
};

const DEFAULT_TABS = [
  "ChatAgent.tsx",
  "EditorCore.tsx",
  "package.json",
] as const;

type TerminalPanelId = "terminal" | "output" | "debug";

type BuilderState = {
  /** True after persisted state is loaded on the client. */
  hasHydrated: boolean;
  setHasHydrated: (v: boolean) => void;

  activity: ActivityId;
  setActivity: (id: ActivityId) => void;

  openTabs: string[];
  activeTab: string;
  selectTab: (name: string) => void;
  closeTab: (name: string) => void;
  openFileTab: (name: string) => void;

  fileContents: Record<string, string>;
  setFileContent: (path: string, content: string) => void;

  mode: BuilderMode;
  setMode: (m: BuilderMode) => void;
  setFiles: (files: Record<string, string>) => void;

  /** Anthropic Claude vs Google Gemini (3.1 Pro) */
  aiProvider: AiProvider;
  setAiProvider: (p: AiProvider) => void;

  /** Optional — e.g. Supabase project id; sent in /api/generate body only, not to the model. */
  projectId: string | null;
  setProjectId: (id: string | null) => void;

  terminalPanel: TerminalPanelId;
  setTerminalPanel: (id: TerminalPanelId) => void;

  aiPanelOpen: boolean;
  openAiAssistant: () => void;
  setAiPanelOpen: (open: boolean) => void;

  /** True while /api/generate is streaming — status bar + chrome use this. */
  aiChatStreaming: boolean;
  setAiChatStreaming: (streaming: boolean) => void;

  /** Live coding animation — path + accumulated content shown in Monaco */
  streamingFile: { path: string; content: string } | null;
  setStreamingFile: (file: { path: string; content: string } | null) => void;
  /** Replace streamed content for the current `streamingFile.path` (each rAF tick). */
  appendStreamingContent: (content: string) => void;

  previewNonce: number;
  previewRefreshing: boolean;
  refreshPreview: () => void;
  openPreviewExternal: () => void;

  statusMessage: string | null;
  flashStatus: (msg: string) => void;

  searchQuery: string;
  setSearchQuery: (q: string) => void;

  navMenuSelection: string;
  /** Updates highlighted menu item (no toast). */
  selectNavMenu: (label: string) => void;
};

let statusTimer: ReturnType<typeof setTimeout> | null = null;

export const useBuilderStore = create<BuilderState>()(
  persist(
    (set, get) => ({
      hasHydrated: false,
      setHasHydrated: (v) => set({ hasHydrated: v }),

      activity: "explorer",
      setActivity: (id) => {
        set({
          activity: id,
          aiPanelOpen: id === "ai",
        });
      },

      openTabs: [...DEFAULT_TABS],
      activeTab: "ChatAgent.tsx",
      selectTab: (name) => {
        if (get().openTabs.includes(name)) {
          set({ activeTab: name });
        }
      },
      closeTab: (name) => {
        const { openTabs, activeTab } = get();
        if (openTabs.length <= 1) {
          get().flashStatus("Keep at least one tab open");
          return;
        }
        const idx = openTabs.indexOf(name);
        if (idx === -1) return;
        const nextTabs = openTabs.filter((t) => t !== name);
        let nextActive = activeTab;
        if (activeTab === name) {
          nextActive = nextTabs[Math.max(0, idx - 1)] ?? nextTabs[0];
        }
        set({ openTabs: nextTabs, activeTab: nextActive });
      },
      openFileTab: (name) => {
        const { openTabs, fileContents } = get();
        if (!fileContents[name]) return;
        if (!openTabs.includes(name)) {
          set({ openTabs: [...openTabs, name], activeTab: name });
        } else {
          set({ activeTab: name });
        }
      },

      fileContents: { ...INITIAL_FILES },
      setFileContent: (path, content) =>
        set((s) => ({
          fileContents: { ...s.fileContents, [path]: content },
        })),

      mode: "rn",
      setMode: (m) => set({ mode: m }),
      aiProvider: "anthropic",
      setAiProvider: (p) => set({ aiProvider: p }),
      projectId: null,
      setProjectId: (id) => set({ projectId: id }),
      setFiles: (files) =>
        set((s) => {
          const keys = Object.keys(files);
          if (keys.length === 0) return s;
          const merged = { ...s.fileContents, ...files };
          // When a real generated app lands, drop legacy starter placeholders.
          if ("app/index.tsx" in files || "App.tsx" in files) {
            delete merged["ChatAgent.tsx"];
            delete merged["EditorCore.tsx"];
          }
          merged["package.json"] = mergePackageJsonForSnack(
            s.fileContents["package.json"],
            files["package.json"] ?? merged["package.json"],
          );
          return {
            fileContents: merged,
            openTabs: keys,
            activeTab: keys[0] ?? s.activeTab,
          };
        }),

      terminalPanel: "terminal",
      setTerminalPanel: (id) => set({ terminalPanel: id }),

      aiPanelOpen: false,
      openAiAssistant: () => set({ aiPanelOpen: true, activity: "ai" }),
      setAiPanelOpen: (open) => set({ aiPanelOpen: open }),

      aiChatStreaming: false,
      setAiChatStreaming: (streaming) => set({ aiChatStreaming: streaming }),

      streamingFile: null,
      setStreamingFile: (file) => set({ streamingFile: file }),
      appendStreamingContent: (content) =>
        set((s) => ({
          streamingFile: s.streamingFile
            ? { ...s.streamingFile, content }
            : null,
        })),

      previewNonce: 0,
      previewRefreshing: false,
      refreshPreview: () => {
        set((s) => ({
          previewRefreshing: true,
          previewNonce: s.previewNonce + 1,
        }));
        window.setTimeout(() => set({ previewRefreshing: false }), 900);
        get().flashStatus("Preview refreshed");
      },
      openPreviewExternal: () => {
        window.open("https://snack.expo.dev", "_blank", "noopener,noreferrer");
        get().flashStatus("Opened Expo Snack in new tab");
      },

      statusMessage: null,
      flashStatus: (msg) => {
        if (statusTimer) clearTimeout(statusTimer);
        set({ statusMessage: msg });
        statusTimer = setTimeout(() => set({ statusMessage: null }), 3200);
      },

      searchQuery: "",
      setSearchQuery: (q) => set({ searchQuery: q }),

      navMenuSelection: "Selection",
      selectNavMenu: (label) => set({ navMenuSelection: label }),
    }),
    {
      name: "dropler-builder-v1",
      storage: createJSONStorage(() => localStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
      partialize: (s) => ({
        activity: s.activity,
        openTabs: s.openTabs,
        activeTab: s.activeTab,
        fileContents: s.fileContents,
        mode: s.mode,
        aiProvider: s.aiProvider,
        projectId: s.projectId,
        terminalPanel: s.terminalPanel,
        searchQuery: s.searchQuery,
        navMenuSelection: s.navMenuSelection,
      }),
    },
  ),
);
