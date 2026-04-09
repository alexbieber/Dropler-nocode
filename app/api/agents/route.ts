import { NextResponse } from "next/server";

import {
  getLanguageModel,
  hasGoogleGenerativeAiApiKey,
} from "@/lib/agents/model";
import type { AgentStepEvent } from "@/lib/agents/orchestrator";
import {
  runDroplerOrchestrator,
  runExpoReviewerOnly,
} from "@/lib/agents/orchestrator";
import type { BuilderMode } from "@/lib/stores/builder-store";

export const maxDuration = 120;

type AgentsBody = {
  prompt?: string;
  mode?: BuilderMode;
  aiProvider?: "anthropic" | "google";
  files?: Record<string, string>;
  expoError?: string;
};

function assertApiKey(provider: "anthropic" | "google"): NextResponse | null {
  if (provider === "google" && !hasGoogleGenerativeAiApiKey()) {
    return NextResponse.json(
      {
        error:
          "Missing Gemini API key — set GOOGLE_GENERATIVE_AI_API_KEY or GEMINI_API_KEY in .env.local (https://aistudio.google.com/apikey)",
      },
      { status: 500 },
    );
  }
  if (provider === "anthropic" && !process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { error: "Missing ANTHROPIC_API_KEY in .env.local" },
      { status: 500 },
    );
  }
  return null;
}

function sseResponse(run: (emit: (data: object) => void) => Promise<void>) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const emit = (data: object) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(data)}\n\n`),
        );
      };
      try {
        await run(emit);
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: "error", message })}\n\n`,
          ),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

export async function POST(req: Request) {
  const body = (await req.json()) as AgentsBody;
  const mode = (body.mode ?? "rn") as BuilderMode;
  const aiProvider = (body.aiProvider ?? "anthropic") as "anthropic" | "google";
  const prompt = body.prompt?.trim() ?? "";
  const expoError = body.expoError?.trim() ?? "";
  const seedFiles = body.files ?? {};

  const keyError = assertApiKey(aiProvider);
  if (keyError) return keyError;

  const model = getLanguageModel(aiProvider);

  if (expoError && !prompt) {
    return sseResponse(async (emit) => {
      const onStep = (step: AgentStepEvent) => emit(step);
      const out = await runExpoReviewerOnly({
        model,
        files: seedFiles,
        expoError,
        onStep,
      });
      emit({
        type: "done",
        kind: "review" as const,
        files: out.files,
        text: out.text,
        stepCount: out.stepCount,
        attempts: out.attempts,
        lastError: out.lastError,
      });
    });
  }

  const userPrompt = [
    prompt || "Improve and complete the project according to the plan tools.",
    expoError ? `Expo / Metro error to fix:\n${expoError}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  return sseResponse(async (emit) => {
    const onStep = (step: AgentStepEvent) => emit(step);
    const out = await runDroplerOrchestrator({
      model,
      userPrompt,
      mode,
      seedFiles,
      onStep,
    });
    emit({
      type: "done",
      kind: "orchestrate" as const,
      files: out.files,
      text: out.text,
      stepCount: out.stepCount,
    });
  });
}
