"use client";

import { isToolUIPart } from "ai";
import type { UIMessage } from "ai";
import { AlertCircle, Check, Loader2 } from "lucide-react";

function toolNameFromPart(
  part: UIMessage["parts"][number],
): string {
  if (part.type === "dynamic-tool") return part.toolName;
  if (part.type.startsWith("tool-")) return part.type.slice("tool-".length);
  return "tool";
}

function isDynamicToolPart(
  part: UIMessage["parts"][number],
): part is Extract<UIMessage["parts"][number], { type: "dynamic-tool" }> {
  return part.type === "dynamic-tool";
}

function describeToolLine(
  part: UIMessage["parts"][number],
): string | undefined {
  const name = toolNameFromPart(part);
  if (!isToolUIPart(part) && !isDynamicToolPart(part)) return undefined;

  const input = "input" in part ? part.input : undefined;
  if (
    name === "write_file" &&
    input &&
    typeof input === "object" &&
    input !== null &&
    "path" in input &&
    typeof (input as { path?: unknown }).path === "string"
  ) {
    return `Writing ${(input as { path: string }).path}…`;
  }
  if (
    name === "create_plan" &&
    input &&
    typeof input === "object" &&
    input !== null &&
    "goal" in input &&
    typeof (input as { goal?: unknown }).goal === "string"
  ) {
    return `Planning: ${(input as { goal: string }).goal.slice(0, 80)}…`;
  }
  if (name === "read_file" && input && typeof input === "object" && input !== null && "path" in input) {
    return `Reading ${String((input as { path: unknown }).path)}`;
  }
  return undefined;
}

function StateIcon({ state }: { state: string }) {
  if (
    state === "input-streaming" ||
    state === "input-available" ||
    state === "approval-requested"
  ) {
    return <Loader2 className="size-3.5 shrink-0 animate-spin text-blue-400" strokeWidth={2} />;
  }
  if (state === "output-available") {
    return <Check className="size-3.5 shrink-0 text-emerald-400" strokeWidth={2} />;
  }
  if (state === "output-error") {
    return <AlertCircle className="size-3.5 shrink-0 text-amber-400" strokeWidth={2} />;
  }
  return <Loader2 className="size-3.5 shrink-0 text-zinc-500" strokeWidth={2} />;
}

type ToolLikePart = Extract<
  UIMessage["parts"][number],
  { toolCallId: string; state: string }
>;

function isToolLikePart(
  part: UIMessage["parts"][number],
): part is ToolLikePart {
  if (part.type === "dynamic-tool") {
    return "toolCallId" in part && "state" in part;
  }
  return (
    isToolUIPart(part) &&
    "toolCallId" in part &&
    "state" in part
  );
}

/**
 * Renders AI SDK v6 tool **parts** (`tool-*`, `dynamic-tool`) with live state:
 * input-streaming → output-available. When `/api/generate` has no tools, this renders nothing.
 */
export function ChatToolIndicators({ message }: { message: UIMessage }) {
  if (message.role !== "assistant") return null;

  const toolParts = message.parts.filter(isToolLikePart);
  if (toolParts.length === 0) return null;

  return (
    <ul className="mt-2 space-y-1.5 border-t border-white/10 pt-2 font-mono text-[10px] text-zinc-400">
      {toolParts.map((part) => {
        const name = toolNameFromPart(part);
        const hint = describeToolLine(part);
        return (
          <li
            key={part.toolCallId}
            className="flex items-start gap-2 rounded-lg bg-black/20 px-2 py-1"
          >
            <StateIcon state={part.state} />
            <span className="min-w-0 flex-1 leading-snug">
              <span className="font-semibold text-zinc-300">{name}</span>
              {hint ? (
                <span className="block text-zinc-500">{hint}</span>
              ) : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
