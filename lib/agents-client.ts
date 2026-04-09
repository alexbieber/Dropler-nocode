import type { AgentStepEvent } from "@/lib/agents/orchestrator";
import type { AiProvider, BuilderMode } from "@/lib/stores/builder-store";

export type PostAgentsBody = {
  prompt?: string;
  mode?: BuilderMode;
  aiProvider?: AiProvider;
  files?: Record<string, string>;
  expoError?: string;
};

export type PostAgentsResponse =
  | {
      kind: "orchestrate";
      files: Record<string, string>;
      text: string;
      stepCount: number;
    }
  | {
      kind: "review";
      files: Record<string, string>;
      text: string;
      stepCount: number;
      attempts: number;
      lastError?: string;
    };

export type { AgentStepEvent };

/**
 * Streams `/api/agents` (SSE). Invokes `onStep` for each tool round (and reviewer sub-steps).
 */
export async function streamDroplerAgents(
  body: PostAgentsBody,
  onStep: (step: AgentStepEvent) => void,
): Promise<PostAgentsResponse> {
  const res = await fetch("/api/agents", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(
      typeof data.error === "string"
        ? data.error
        : `Agents request failed (${res.status})`,
    );
  }

  const reader = res.body?.getReader();
  if (!reader) {
    throw new Error("No response body");
  }

  const decoder = new TextDecoder();
  let buffer = "";
  let final: PostAgentsResponse | null = null;

  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      let parsed: unknown;
      try {
        parsed = JSON.parse(line.slice(6));
      } catch {
        continue;
      }
      if (!parsed || typeof parsed !== "object") continue;
      const o = parsed as Record<string, unknown>;

      if (o.type === "step") {
        onStep(parsed as AgentStepEvent);
      }
      if (o.type === "error") {
        throw new Error(
          typeof o.message === "string" ? o.message : "Agent error",
        );
      }
      if (o.type === "done") {
        const rest = { ...o } as Record<string, unknown>;
        delete rest.type;
        final = rest as PostAgentsResponse;
      }
    }

    if (done) break;
  }

  if (!final) {
    throw new Error("Stream ended without a done event");
  }
  return final;
}

/** Blocking helper — uses streaming transport with a no-op step handler. */
export async function postDroplerAgents(
  body: PostAgentsBody,
): Promise<PostAgentsResponse> {
  return streamDroplerAgents(body, () => {});
}
