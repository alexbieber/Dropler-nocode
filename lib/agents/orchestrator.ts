import { generateText, stepCountIs, tool, zodSchema } from "ai";
import type { LanguageModel } from "ai";
import { z } from "zod";

import { selectRelevantFiles } from "@/lib/context/relevance";
import type { BuilderMode } from "@/lib/stores/builder-store";
import { parseAIResponse } from "@/lib/parser";

export const MAX_ORCHESTRATOR_STEPS = 20;
const MAX_REVIEW_ATTEMPTS = 3;
const REVIEWER_MAX_FILES = 8;

function modeHints(mode: BuilderMode): string {
  switch (mode) {
    case "rn":
      return `Target: Expo SDK 54, expo-router file-based routes, @expo/vector-icons, react-native-reanimated, Expo SDK packages only — no bare React Native CLI.
For visual reliability in Snack web preview, prefer React Native StyleSheet/inline styles. If you choose NativeWind className, include complete NativeWind config files.
Design bar: modern mobile UI with clear visual hierarchy, good spacing rhythm, safe-area awareness, accessible touch targets, and polished interaction states.`;
    case "web":
      return `Target: React 18, Tailwind, framer-motion, lucide-react, dark mode.`;
    case "3d":
      return `Target: @react-three/fiber, @react-three/drei, @react-three/postprocessing — visually rich scenes.`;
    default:
      return "";
  }
}

export const PLANNER_SYSTEM = `You are the Dropler Planner. Given a product goal, output a concise structured plan as JSON only (no markdown fences):
{ "tasks": string[], "screens": string[], "navigation": string, "components": string[], "dataNotes": string }
Keep tasks ordered and implementation-ready.`;

export const REVIEWER_SYSTEM = `You are the Dropler Reviewer. You fix Expo / Metro / TypeScript errors in the project.
Return ONLY raw JSON, no markdown fences:
{ "files": { "path/to/file.tsx": "full file content" }, "description": "one line summary of fixes" }
Include every file you change with complete content. Preserve unrelated files by omitting them from "files" (only changed paths).`;

function requiredFilesForMode(mode: BuilderMode): string[] {
  switch (mode) {
    case "rn":
      return [
        "app/_layout.tsx",
        "app/index.tsx",
        "app.json",
        "package.json",
        "babel.config.js",
        "tailwind.config.js",
        "global.css",
      ];
    case "web":
      return ["App.tsx", "package.json"];
    case "3d":
      return ["App.tsx", "package.json"];
    default:
      return ["package.json"];
  }
}

export function orchestratorSystem(mode: BuilderMode): string {
  return `You are the Dropler Orchestrator — the brain that sequences specialized steps via tools (like Cursor, not a single-shot chat).

${modeHints(mode)}

Workflow:
1. Call create_plan with the user's goal to capture screens, tasks, and navigation before coding.
2. Implement using write_file (and read_file when you need existing content). Prefer small, coherent files.
3. If the prompt includes an Expo/Metro stack trace or runtime error section, call review_expo_error with the full error text early so fixes apply to the same project state.
4. Call check_app_completion before finishing. If any files are missing or empty, continue with write_file/read_file until check_app_completion reports ok=true.
5. Do not paste huge code blobs in plain assistant text — use write_file.

You have at most ${MAX_ORCHESTRATOR_STEPS} tool steps. Prefer tools over freeform code.

Do not finish after planning. After create_plan, call write_file at least once before ending.
Never output Done until check_app_completion reports ok=true.
Do NOT output placeholder code. Avoid TODOs, "coming soon", stubs, or pseudo-code.
For RN mode, generate a complete runnable Expo Router app with excellent UX and working logic, not partial snippets.
For RN mode, code quality must be production-like: clean component structure, clear naming, robust event handling, and edge-case handling.
For RN mode, UI quality must feel modern: strong typography hierarchy, consistent spacing scale, elevated surfaces/cards where appropriate, and responsive layout behavior.
For RN mode, produce a multi-file structure: app/*, components/*, and at least one hooks/* or lib/* helper file.
For UI-heavy prompts (e.g. calculator/forms/dashboards), produce polished, usable layout with proper spacing, alignment, and responsive sizing.
For web/3d mode, split UI into components instead of a single giant file whenever practical.
Before finishing, verify that imports are consistent with written files and package.json has required runtime deps.
After all required write_file calls are complete, reply with exactly one word: Done`;
}

function containsPlaceholderText(content: string): boolean {
  return /\b(TODO|FIXME|coming soon|placeholder|lorem ipsum|stub)\b/i.test(
    content,
  );
}

function parseJsonObject(raw: string | undefined): Record<string, unknown> | null {
  if (!raw?.trim()) return null;
  try {
    const v = JSON.parse(raw) as unknown;
    if (v && typeof v === "object") return v as Record<string, unknown>;
    return null;
  } catch {
    return null;
  }
}

function completionChecksForMode(
  mode: BuilderMode,
  files: Record<string, string>,
  requiredFiles: string[],
) {
  const missing = requiredFiles.filter((path) => !(path in files));
  const empty = requiredFiles.filter(
    (path) => path in files && (files[path] ?? "").trim().length < 8,
  );

  const minimumBytes: Record<string, number> =
    mode === "rn"
      ? {
          "app/_layout.tsx": 80,
          "app/index.tsx": 700,
          "package.json": 220,
          "app.json": 80,
        }
      : {
          "App.tsx": 300,
          "package.json": 180,
        };

  const tooSmall = requiredFiles.filter((path) => {
    const min = minimumBytes[path];
    if (!min) return false;
    return (files[path] ?? "").trim().length < min;
  });

  const placeholders = Object.entries(files)
    .filter(([, content]) => containsPlaceholderText(content))
    .map(([path]) => path)
    .slice(0, 20);

  const issues: string[] = [];
  const allPaths = Object.keys(files);
  const minFileCount = mode === "rn" ? 8 : 5;
  if (allPaths.length < minFileCount) {
    issues.push(`too few files: expected at least ${minFileCount}, got ${allPaths.length}`);
  }

  const hasComponentFile = allPaths.some((p) => /^components\/.+\.(t|j)sx?$/.test(p));
  if (!hasComponentFile) {
    issues.push("missing reusable component files under components/");
  }

  if (mode === "rn") {
    const index = files["app/index.tsx"] ?? "";
    if (!/export\s+default/.test(index)) {
      issues.push("app/index.tsx must export default component");
    }
    if (!/(TouchableOpacity|Pressable|Button)/.test(index)) {
      issues.push("app/index.tsx appears to lack interactive controls");
    }
    if (!/(useState|useReducer)/.test(index)) {
      issues.push("app/index.tsx should include local interaction state");
    }
    if ((files["app/index.tsx"] ?? "").trim().length < 1200) {
      issues.push("app/index.tsx appears too small for a complete RN screen");
    }
    const hasHelperFile = allPaths.some((p) => /^(hooks|lib)\//.test(p));
    if (!hasHelperFile) {
      issues.push("missing helper logic files under hooks/ or lib/");
    }
    const hasAllDigits = ["0","1","2","3","4","5","6","7","8","9"].every(
      (d) => index.includes(`"${d}"`) || index.includes(`'${d}'`),
    );
    if (!hasAllDigits) {
      issues.push("ui appears incomplete: expected full numeric control set (0-9)");
    }

    const pkg = parseJsonObject(files["package.json"]);
    const deps =
      (pkg?.dependencies as Record<string, string> | undefined) ?? {};
    for (const dep of [
      "expo",
      "expo-router",
      "react",
      "react-native",
      "react-native-reanimated",
      "nativewind",
      "react-native-safe-area-context",
      "react-native-screens",
    ]) {
      if (!deps[dep]) issues.push(`package.json missing dependency: ${dep}`);
    }
    const usesClassName = Object.values(files).some((content) =>
      /\bclassName=/.test(content),
    );
    if (usesClassName) {
      const babel = files["babel.config.js"] ?? "";
      const metro = files["metro.config.js"] ?? "";
      const tailwind = files["tailwind.config.js"] ?? "";
      if (!/nativewind\/babel/.test(babel)) {
        issues.push("className used but babel.config.js missing nativewind/babel");
      }
      if (!/nativewind\/metro/.test(metro)) {
        issues.push("className used but metro.config.js missing nativewind/metro");
      }
      if (!/nativewind\/preset/.test(tailwind)) {
        issues.push("className used but tailwind.config.js missing nativewind preset");
      }
    }
    const expoVersion = deps.expo;
    if (expoVersion && !expoVersion.includes("54")) {
      issues.push(`package.json expo version should target SDK 54 (found: ${expoVersion})`);
    }
  } else {
    const hasStyleFile = allPaths.some((p) => /\.(css|scss)$/.test(p));
    if (!hasStyleFile) {
      issues.push("missing stylesheet file (.css/.scss) for non-RN mode");
    }
  }

  return {
    missing,
    empty,
    tooSmall,
    placeholders,
    issues,
  };
}

export type OrchestratorResult = {
  files: Record<string, string>;
  text: string;
  stepCount: number;
};

/** SSE-friendly step events (e.g. /api/agents). */
export type AgentStepEvent = {
  type: "step";
  tool: string;
  path?: string;
  step: number;
};

/**
 * Reads model text as ParsedApp and merges into projectFiles. Returns true on success.
 */
export function tryMergeParsedFiles(
  raw: string,
  projectFiles: Record<string, string>,
): { ok: true; description?: string } | { ok: false; error: string } {
  try {
    const parsed = parseAIResponse(raw);
    Object.assign(projectFiles, parsed.files);
    return { ok: true, description: parsed.description };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

function filesForReviewerPrompt(
  projectFiles: Record<string, string>,
  errorQuery: string,
): Record<string, string> {
  let relevant = selectRelevantFiles(projectFiles, errorQuery, REVIEWER_MAX_FILES);
  if (Object.keys(relevant).length === 0 && Object.keys(projectFiles).length > 0) {
    relevant = Object.fromEntries(
      Object.entries(projectFiles).slice(0, REVIEWER_MAX_FILES),
    );
  }
  return relevant;
}

function emitToolStep(
  onStep: ((e: AgentStepEvent) => void) | undefined,
  tool: string,
  step: number,
  path?: string,
) {
  onStep?.({ type: "step", tool, path, step });
}

/** Best-effort path from tool result (write_file / read_file). */
function pathFromToolResult(tr: {
  toolName: string;
  output?: unknown;
  input?: unknown;
}): string | undefined {
  const out = tr.output as { path?: string } | undefined;
  const inn = tr.input as { path?: string } | undefined;
  if (out?.path && typeof out.path === "string") return out.path;
  if (inn?.path && typeof inn.path === "string") return inn.path;
  return undefined;
}

/**
 * Shared tool definitions for `generateText` (blocking) and `streamText` (live tool UI parts).
 * Mutates `projectFiles` in place when tools run.
 */
export function makeOrchestratorTools(
  projectFiles: Record<string, string>,
  model: LanguageModel,
  mode: BuilderMode,
  onStep?: (e: AgentStepEvent) => void,
) {
  const requiredFiles = requiredFilesForMode(mode);
  return {
    create_plan: tool({
      description:
        "Planner: turn the user goal into a structured JSON plan (screens, tasks, navigation).",
      inputSchema: zodSchema(z.object({ goal: z.string() })),
      execute: async ({ goal }) => {
        const r = await generateText({
          model,
          system: PLANNER_SYSTEM,
          prompt: goal,
          stopWhen: stepCountIs(1),
          maxOutputTokens: 1024,
        });
        return { planText: r.text };
      },
    }),

    write_file: tool({
      description: "Coder: write or replace a full file path with complete content.",
      inputSchema: zodSchema(
        z.object({
          path: z.string(),
          content: z.string(),
        }),
      ),
      execute: async ({ path, content }) => {
        projectFiles[path] = content;
        return { ok: true as const, path, bytes: content.length };
      },
    }),

    read_file: tool({
      description: "Read an existing file from the working project.",
      inputSchema: zodSchema(z.object({ path: z.string() })),
      execute: async ({ path }) => ({
        path,
        content: projectFiles[path] ?? "",
      }),
    }),

    check_app_completion: tool({
      description:
        "Validate app completeness for the current mode. Returns required, missing, and empty files.",
      inputSchema: zodSchema(z.object({})),
      execute: async () => {
        const checks = completionChecksForMode(
          mode,
          projectFiles,
          requiredFiles,
        );
        return {
          ok:
            checks.missing.length === 0 &&
            checks.empty.length === 0 &&
            checks.tooSmall.length === 0 &&
            checks.placeholders.length === 0 &&
            checks.issues.length === 0,
          required: requiredFiles,
          missing: checks.missing,
          empty: checks.empty,
          tooSmall: checks.tooSmall,
          placeholders: checks.placeholders,
          issues: checks.issues,
        };
      },
    }),

    review_expo_error: tool({
      description:
        "Reviewer: pass the raw Metro / Expo / red-box error or stack trace. Patches project files (up to 3 internal attempts).",
      inputSchema: zodSchema(z.object({ errorLog: z.string() })),
      execute: async ({ errorLog }) => {
        let lastErr: string | undefined;
        for (let attempt = 1; attempt <= MAX_REVIEW_ATTEMPTS; attempt++) {
          emitToolStep(onStep, "reviewer_inner", attempt - 1);
          const relevant = filesForReviewerPrompt(projectFiles, errorLog);
          const r = await generateText({
            model,
            system: REVIEWER_SYSTEM,
            prompt: `Attempt ${attempt}/${MAX_REVIEW_ATTEMPTS}.

Error / stack trace:
${errorLog.trim()}

Relevant project files (JSON):
${JSON.stringify(relevant, null, 2)}

Return ONLY JSON: { "files": { ... }, "description": "..." }`,
            stopWhen: stepCountIs(1),
            maxOutputTokens: 8192,
          });
          const merged = tryMergeParsedFiles(r.text, projectFiles);
          if (merged.ok) {
            return {
              ok: true as const,
              attempt,
              description: merged.description,
            };
          }
          lastErr = merged.error;
        }
        return { ok: false as const, lastError: lastErr };
      },
    }),
  };
}

/**
 * Standalone Expo error loop (up to MAX_REVIEW_ATTEMPTS). Used by /api/agents when only expoError is sent.
 */
export async function runExpoReviewerOnly(input: {
  model: LanguageModel;
  files: Record<string, string>;
  expoError: string;
  onStep?: (e: AgentStepEvent) => void;
}): Promise<OrchestratorResult & { attempts: number; lastError?: string }> {
  const projectFiles = { ...input.files };
  let lastText = "";
  let lastErr: string | undefined;

  for (let attempt = 1; attempt <= MAX_REVIEW_ATTEMPTS; attempt++) {
    emitToolStep(input.onStep, "reviewer", attempt - 1);
    const relevant = filesForReviewerPrompt(projectFiles, input.expoError);
    const result = await generateText({
      model: input.model,
      system: REVIEWER_SYSTEM,
      prompt: `Attempt ${attempt}/${MAX_REVIEW_ATTEMPTS}.

Error / stack trace:
${input.expoError.trim()}

Relevant project files (JSON):
${JSON.stringify(relevant, null, 2)}

Return ONLY JSON: { "files": { ... }, "description": "..." }`,
      stopWhen: stepCountIs(1),
      maxOutputTokens: 8192,
    });
    lastText = result.text;
    const merged = tryMergeParsedFiles(result.text, projectFiles);
    if (merged.ok) {
      return {
        files: projectFiles,
        text: lastText,
        stepCount: attempt,
        attempts: attempt,
      };
    }
    lastErr = merged.error;
  }

  return {
    files: projectFiles,
    text: lastText,
    stepCount: MAX_REVIEW_ATTEMPTS,
    attempts: MAX_REVIEW_ATTEMPTS,
    lastError: lastErr,
  };
}

export async function runDroplerOrchestrator(input: {
  model: LanguageModel;
  userPrompt: string;
  mode: BuilderMode;
  seedFiles?: Record<string, string>;
  onStep?: (e: AgentStepEvent) => void;
}): Promise<OrchestratorResult> {
  const projectFiles: Record<string, string> = { ...input.seedFiles };
  const model = input.model;
  const onStep = input.onStep;

  const tools = makeOrchestratorTools(projectFiles, model, input.mode, onStep);

  const result = await generateText({
    model,
    system: orchestratorSystem(input.mode),
    prompt: input.userPrompt.trim(),
    tools,
    stopWhen: stepCountIs(MAX_ORCHESTRATOR_STEPS),
    maxOutputTokens: 8192,
    onStepFinish: (event) => {
      const step = event.stepNumber;
      for (const tr of event.toolResults) {
        if (tr.type !== "tool-result") continue;
        emitToolStep(onStep, tr.toolName, step, pathFromToolResult(tr));
      }
    },
  });

  return {
    files: projectFiles,
    text: result.text,
    stepCount: result.steps.length,
  };
}
