import {
  createUIMessageStream,
  createUIMessageStreamResponse,
  generateId,
  streamText,
  stepCountIs,
  type UIMessage,
} from "ai";

import { getLanguageModel, hasGoogleGenerativeAiApiKey } from "@/lib/agents/model";
import type { AgentStepEvent } from "@/lib/agents/orchestrator";
import {
  makeOrchestratorTools,
  MAX_ORCHESTRATOR_STEPS,
  orchestratorSystem,
  runExpoReviewerOnly,
} from "@/lib/agents/orchestrator";
import { buildFileContext } from "@/lib/context/build-file-context";
import { contextAgent } from "@/lib/context/context-agent";
import {
  getLastUserPromptForOrchestrator,
  getLastUserQuery,
  lastUserMessageHasFiles,
} from "@/lib/context/extract-query";
import type { BuilderMode } from "@/lib/stores/builder-store";

export const maxDuration = 120;

export async function POST(req: Request) {
  const body = await req.json();
  const messages = body.messages as UIMessage[];
  const mode = (body.mode ?? "rn") as BuilderMode;
  const aiProvider = (body.aiProvider ?? "anthropic") as "anthropic" | "google";
  const currentFiles =
    (body.currentFiles as Record<string, string> | undefined) ?? {};
  const expoError = (body.expoError as string | undefined)?.trim() ?? "";

  if (aiProvider === "google") {
    if (!hasGoogleGenerativeAiApiKey()) {
      return new Response(
        JSON.stringify({
          error:
            "Missing Gemini API key — set GOOGLE_GENERATIVE_AI_API_KEY or GEMINI_API_KEY in .env.local (https://aistudio.google.com/apikey)",
        }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }
  } else if (!process.env.ANTHROPIC_API_KEY) {
    return new Response(
      JSON.stringify({ error: "Missing ANTHROPIC_API_KEY in .env.local" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  const model = getLanguageModel(aiProvider);

  const userText = getLastUserQuery(messages);
  const promptForOrchestrator = getLastUserPromptForOrchestrator(messages);
  const hasFiles = lastUserMessageHasFiles(messages);

  /** Same idea as /api/agents: error-only fix without a user prompt in the thread. */
  const reviewOnly = Boolean(expoError && !userText && !hasFiles);

  if (reviewOnly) {
    const stream = createUIMessageStream({
      originalMessages: messages,
      execute: async ({ writer }) => {
        const messageId = generateId();
        writer.write({ type: "start", messageId });

        const textId = generateId();
        writer.write({ type: "text-start", id: textId });

        const stepLines: string[] = [];
        const onStep = (e: AgentStepEvent) => {
          stepLines.push(`[${e.tool}]${e.path ? ` ${e.path}` : ""}`);
          writer.write({
            type: "text-delta",
            id: textId,
            delta: `${stepLines.length === 1 ? "" : "\n"}· ${e.tool}${e.path ? ` — ${e.path}` : ""}`,
          });
        };

        const out = await runExpoReviewerOnly({
          model,
          files: currentFiles,
          expoError,
          onStep,
        });
        const files = out.files;
        const text = out.text;
        const description = out.lastError
          ? "Expo review (parse may have failed)"
          : "Expo error review";

        const jsonPayload = JSON.stringify({ files, description }, null, 2);

        writer.write({
          type: "text-delta",
          id: textId,
          delta: `${stepLines.length ? "\n\n" : ""}${jsonPayload}`,
        });
        writer.write({ type: "text-end", id: textId });

        writer.write({
          type: "finish",
          finishReason: "stop",
          messageMetadata: {
            dropler: {
              files,
              description,
              orchestratorText: text,
            },
          },
        });
      },
    });

    return createUIMessageStreamResponse({ stream });
  }

  const query = userText || promptForOrchestrator;
  const relevantFiles = await contextAgent.findRelevant(query, currentFiles, {
    // Fast path: avoid embedding API latency on chat generation route.
    strategy: "lexical",
    topK: 4,
    contentPrefixLen: 4000,
  });
  const ctx = buildFileContext(relevantFiles);
  const userPrompt = [
    promptForOrchestrator || "Improve and complete the project.",
    ctx ? `\n\n---\n${ctx}` : "",
    expoError ? `Expo / Metro error to fix:\n${expoError}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const projectFiles: Record<string, string> = { ...currentFiles };
  const tools = makeOrchestratorTools(projectFiles, model, mode);

  const result = streamText({
    model,
    system: orchestratorSystem(mode),
    prompt: userPrompt,
    tools,
    stopWhen: stepCountIs(MAX_ORCHESTRATOR_STEPS),
    maxOutputTokens: 8192,
  });

  return result.toUIMessageStreamResponse({
    originalMessages: messages,
    messageMetadata: ({ part }) => {
      if (part.type !== "finish") return undefined;
      return {
        dropler: {
          files: projectFiles,
          description: "App generated",
        },
      };
    },
  });
}
