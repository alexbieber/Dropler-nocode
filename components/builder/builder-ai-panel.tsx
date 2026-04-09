"use client";

/**
 * Dropler AI panel — Vercel AI SDK `useChat` + Zustand.
 *
 * - On finish: `message.metadata.dropler` → `animateFiles()` (commits via `setFiles`, then types each file in Monaco).
 */

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, isToolUIPart, type UIMessage } from "ai";
import { ImagePlus, Sparkles, X } from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

import { trimMessages } from "@/lib/chat/trim-messages";
import { useBuilderStore } from "@/lib/stores/builder-store";

import { ChatToolIndicators } from "./chat-tool-indicators";

const MODES = [
  { id: "rn" as const, label: "📱 React Native" },
  { id: "web" as const, label: "🌐 Website" },
  { id: "3d" as const, label: "🎨 3D Scene" },
];

function getMessageText(m: UIMessage): string {
  return m.parts
    .filter(
      (p): p is { type: "text"; text: string } =>
        p.type === "text" && "text" in p,
    )
    .map((p) => p.text)
    .join("");
}

function previewAssistantText(text: string, max = 480): string {
  const t = text.trim();
  if (!t) return "";
  if (t.length <= max) return t;
  return `${t.slice(0, max)}…`;
}

const CHARS_PER_FRAME = 100;
const FILE_GAP_MS = 180;

function animateFiles(
  files: Record<string, string>,
  description: string,
  flashStatus: (msg: string) => void,
) {
  const store = useBuilderStore.getState();

  store.setFiles(files);

  const paths = Object.keys(files);
  let fileIdx = 0;

  function animateNext() {
    if (fileIdx >= paths.length) {
      store.setStreamingFile(null);
      flashStatus(`✓ ${description}`);
      return;
    }

    const path = paths[fileIdx++];
    const content = files[path];

    store.openFileTab(path);
    store.setStreamingFile({ path, content: "" });

    let pos = 0;

    function tick() {
      pos = Math.min(pos + CHARS_PER_FRAME, content.length);
      store.appendStreamingContent(content.slice(0, pos));

      if (pos < content.length) {
        requestAnimationFrame(tick);
      } else {
        store.setFileContent(path, content);
        store.setStreamingFile(null);
        window.setTimeout(animateNext, FILE_GAP_MS);
      }
    }

    requestAnimationFrame(tick);
  }

  animateNext();
}

export function BuilderAiPanel() {
  const open = useBuilderStore((s) => s.aiPanelOpen);
  const setOpen = useBuilderStore((s) => s.setAiPanelOpen);
  const mode = useBuilderStore((s) => s.mode);
  const setMode = useBuilderStore((s) => s.setMode);
  const aiProvider = useBuilderStore((s) => s.aiProvider);
  const setAiProvider = useBuilderStore((s) => s.setAiProvider);
  const flashStatus = useBuilderStore((s) => s.flashStatus);
  const setAiChatStreaming = useBuilderStore((s) => s.setAiChatStreaming);
  const projectId = useBuilderStore((s) => s.projectId);

  const [input, setInput] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [attachmentHint, setAttachmentHint] = useState<string | null>(null);
  const [hasAttachment, setHasAttachment] = useState(false);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/generate",
        body: () => {
          const {
            mode: m,
            aiProvider: p,
            fileContents,
            projectId: pid,
          } = useBuilderStore.getState();
          return {
            mode: m,
            aiProvider: p,
            currentFiles: fileContents,
            projectId: pid ?? undefined,
          };
        },
        prepareSendMessagesRequest: ({
          id,
          messages: reqMessages,
          body,
          trigger,
          messageId,
        }) => ({
          body: {
            ...body,
            id,
            messages: trimMessages(reqMessages, { maxTurns: 20 }),
            trigger,
            messageId,
          },
        }),
      }),
    [],
  );

  const { messages, sendMessage, status, stop } = useChat({
    id: `dropler-chat-${mode}-${aiProvider}`,
    transport,

    onFinish: ({ message }) => {
      if (message.role !== "assistant") return;

      type DroplerMeta = {
        dropler?: { files?: Record<string, string>; description?: string };
      };
      const meta = (message.metadata as DroplerMeta | undefined)?.dropler;

      if (meta?.files && Object.keys(meta.files).length > 0) {
        animateFiles(
          meta.files,
          meta.description ?? "App generated",
          flashStatus,
        );
        return;
      }

      type Ann = {
        dropler?: { files?: Record<string, string>; description?: string };
      };
      const ann = (
        message as { annotations?: Ann[] }
      ).annotations?.find((a) => a.dropler?.files);
      if (ann?.dropler?.files && Object.keys(ann.dropler.files).length > 0) {
        animateFiles(
          ann.dropler.files,
          ann.dropler.description ?? "App generated",
          flashStatus,
        );
        return;
      }

      console.warn(
        "[Dropler] No files in message. Full message:",
        JSON.stringify(message, null, 2),
      );
      flashStatus("⚠ Files generated but not received — check console");
    },

    onError: () => flashStatus("✗ AI request failed"),
  });

  const isLoading = status === "streaming" || status === "submitted";

  useEffect(() => {
    setAiChatStreaming(isLoading);
  }, [isLoading, setAiChatStreaming]);

  const handleInputChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLoading) return;
    const text = input.trim();
    const files = fileInputRef.current?.files;
    const hasFiles = Boolean(files && files.length > 0);
    if (!text && !hasFiles) return;

    if (hasFiles && files) {
      void sendMessage({
        text:
          text ||
          "Describe this image and implement it in the selected target stack.",
        files,
      });
      const inputEl = fileInputRef.current;
      if (inputEl) inputEl.value = "";
      setAttachmentHint(null);
      setHasAttachment(false);
    } else {
      void sendMessage({ text });
    }
    setInput("");
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-end bg-black/50 p-4 backdrop-blur-sm md:items-center md:justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-panel-title"
    >
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        aria-label="Close AI panel"
        onClick={() => {
          if (isLoading) stop();
          setOpen(false);
        }}
      />
      <div className="relative z-10 flex h-[min(85vh,720px)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#111113] shadow-[var(--shadow-float)]">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/5 px-3 py-2">
          <div className="flex items-center gap-2">
            <Sparkles className="size-5 text-primary" strokeWidth={2} />
            <h2 id="ai-panel-title" className="text-sm font-semibold text-on-surface">
              Dropler AI
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              if (isLoading) stop();
              setOpen(false);
            }}
            className="rounded-lg p-1 text-on-surface-variant hover:bg-white/10 hover:text-white"
            aria-label="Close"
          >
            <X className="size-5" strokeWidth={2} />
          </button>
        </div>

        <div className="space-y-2 border-b border-white/5 p-3">
          <div className="flex flex-wrap gap-1.5">
            <span className="w-full text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
              Model
            </span>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => setAiProvider("anthropic")}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                aiProvider === "anthropic"
                  ? "bg-violet-600 text-white"
                  : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"
              } disabled:opacity-40`}
            >
              Claude Sonnet 4.5
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => setAiProvider("google")}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                aiProvider === "google"
                  ? "bg-emerald-600 text-white"
                  : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"
              } disabled:opacity-40`}
            >
              Gemini 3.1 Pro
            </button>
          </div>
          <p className="text-[10px] text-zinc-600">
            Claude = faster · Gemini = better for image inputs
          </p>
          <div className="flex flex-wrap gap-1.5">
            <span className="w-full text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
              Target
            </span>
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={isLoading}
                onClick={() => setMode(m.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  mode === m.id
                    ? "bg-[#1172e2] text-white"
                    : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"
                } disabled:opacity-40`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 text-sm">
          {messages.length === 0 && (
            <div className="pt-8 text-center text-xs text-zinc-500">
              Describe your app and hit ⚡
              <br />
              <span className="text-zinc-600">
                e.g. &quot;Build a dark fitness tracker with animated progress rings&quot;
              </span>
            </div>
          )}
          {messages.map((m) => {
            const assistantText =
              m.role === "assistant" ? getMessageText(m).trim() : "";
            const assistantHasTools =
              m.role === "assistant" &&
              m.parts.some((p) => {
                if (p.type === "dynamic-tool") return true;
                return isToolUIPart(p);
              });

            return (
              <div
                key={m.id}
                className={
                  m.role === "user"
                    ? "ml-auto max-w-[85%] self-end rounded-2xl rounded-br-sm bg-[#1172e2] px-3 py-2 text-white"
                    : m.role === "system"
                      ? "max-w-[85%] rounded-2xl rounded-bl-sm border border-amber-500/20 bg-amber-950/40 px-3 py-2 font-mono text-[10px] leading-relaxed text-amber-100/90"
                      : "max-w-[85%] rounded-2xl rounded-bl-sm bg-zinc-800/60 px-3 py-2 font-mono text-[11px] leading-relaxed text-zinc-300"
                }
              >
                {m.role === "user" ? (
                  <div className="space-y-2">
                    {getMessageText(m) ? (
                      <p className="whitespace-pre-wrap break-words">
                        {getMessageText(m)}
                      </p>
                    ) : null}
                    {m.parts
                      .filter(
                        (p): p is { type: "file"; url: string; mediaType: string } =>
                          p.type === "file" && "url" in p,
                      )
                      .map((p) => (
                        // eslint-disable-next-line @next/next/no-img-element -- data URLs / blob from SDK
                        <img
                          key={`${m.id}-${p.url.slice(0, 48)}`}
                          src={p.url}
                          alt=""
                          className="max-h-40 max-w-full rounded-lg border border-white/20 object-contain"
                        />
                      ))}
                  </div>
                ) : m.role === "system" ? (
                  getMessageText(m)
                ) : (
                  <>
                    {assistantText ? (
                      <p className="whitespace-pre-wrap break-words">
                        {previewAssistantText(assistantText)}
                      </p>
                    ) : null}
                    <ChatToolIndicators message={m} />
                    {!assistantText && !assistantHasTools ? (
                      <p className="text-zinc-500">⚡ Waiting for response…</p>
                    ) : null}
                  </>
                )}
              </div>
            );
          })}
          {isLoading && (
            <div className="animate-pulse text-xs text-blue-400">
              Generating…
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="shrink-0 border-t border-white/5 p-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={() => {
              const n = fileInputRef.current?.files?.length ?? 0;
              setAttachmentHint(n > 0 ? `${n} image(s) attached` : null);
              setHasAttachment(n > 0);
            }}
          />
          {attachmentHint ? (
            <p className="mb-2 text-[10px] text-zinc-500">{attachmentHint}</p>
          ) : null}
          {projectId ? (
            <p className="mb-2 text-[10px] text-zinc-600">
              Project: {projectId}
            </p>
          ) : null}
          <div className="flex gap-2">
            <textarea
              data-ai-input
              value={input}
              onChange={handleInputChange}
              placeholder="Build a fitness tracker with dark theme, streak counter, animated charts..."
              rows={2}
              className="flex-1 resize-none rounded-xl border border-white/5 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-blue-500/40"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
            />
            <button
              type="button"
              title="Attach image (Vision)"
              disabled={isLoading}
              onClick={() => fileInputRef.current?.click()}
              className="shrink-0 rounded-xl border border-white/10 bg-zinc-800 px-3 text-zinc-300 hover:bg-zinc-700 disabled:opacity-30"
            >
              <ImagePlus className="size-5" strokeWidth={2} />
            </button>
            <button
              type="submit"
              disabled={isLoading || (!input.trim() && !hasAttachment)}
              className="rounded-xl bg-[#1172e2] px-4 text-sm font-bold text-white transition-colors hover:bg-blue-500 disabled:opacity-30"
            >
              {isLoading ? "…" : "⚡"}
            </button>
          </div>
          <p className="mt-1.5 text-[10px] text-zinc-600">
            Enter to send · Shift+Enter for new line · Image button for screenshots
          </p>
        </form>
      </div>
    </div>
  );
}
