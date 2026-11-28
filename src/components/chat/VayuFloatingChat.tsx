"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { RotateCcw, Send, Sparkles, Trash2, X } from "lucide-react";
import { VayuDostLogo } from "@/components/brand/VayuDostLogo";
import type { GeoLocation, LiveAqiPayload } from "@/types";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  isError?: boolean;
}

interface VayuFloatingChatProps {
  activeLocation: GeoLocation;
  aqi: LiveAqiPayload | null;
}

const SUGGESTED_QUESTIONS = [
  "Is it safe to go outside today?",
  "Can my child play outside?",
  "When should I open my windows?",
  "How can I improve indoor air?",
  "Compare my saved cities right now",
  "Help build a family clean-air routine",
];

const FOLLOWUP_QUESTIONS = [
  "Explain this in simpler terms",
  "Suggest safer indoor alternatives",
  "What does today's AQI band mean?",
];

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedMessageText({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (trimmed.startsWith("* ") || trimmed.startsWith("- ")) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#287A55] dark:bg-[#6EE7B7]" />
              <span>{renderInlineBold(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={i}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
}

export function VayuFloatingChat({
  activeLocation,
  aqi,
}: VayuFloatingChatProps) {
  const prefersReducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [lastUserPrompt, setLastUserPrompt] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    }
  }, [messages, open, isStreaming, prefersReducedMotion]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
    };
  }, []);

  const sendMessage = async (questionText: string, replaceLastError = false) => {
    const trimmed = questionText.trim();
    if (!trimmed) return;

    // Cancel any in-flight stream cleanly so rapid follow-ups never race
    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    setLastUserPrompt(trimmed);
    setInput("");

    const baseHistory = replaceLastError
      ? messages.filter((m) => !m.isError)
      : [
          ...messages,
          {
            id: `u-${Date.now()}`,
            role: "user" as const,
            content: trimmed,
          },
        ];

    const assistantId = `a-${Date.now()}`;
    setMessages([
      ...baseHistory,
      { id: assistantId, role: "assistant", content: "" },
    ]);
    setIsStreaming(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: baseHistory
            .filter((m) => m.content.trim().length > 0 && !m.isError)
            .map((m) => ({ role: m.role, content: m.content })),
          location: {
            name: activeLocation.name,
            lat: activeLocation.lat,
            lon: activeLocation.lon,
            admin1: activeLocation.admin1,
            country: activeLocation.country,
          },
        }),
      });

      if (!res.ok || !res.body) {
        let fallbackMsg =
          "Vayu couldn't reach live guidance right now. Check your live CPCB score and Today's Plan, then tap Retry.";
        try {
          const data = (await res.json()) as { error?: string };
          if (data?.error) fallbackMsg = data.error;
        } catch {
          // ignore JSON parse failure
        }
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: fallbackMsg, isError: true }
              : m
          )
        );
        return;
      }

      const contentType = res.headers.get("content-type") ?? "";
      if (contentType.includes("application/json")) {
        const json = (await res.json()) as {
          reply?: string;
          message?: string;
          text?: string;
          error?: string;
        };
        const replyText = json.reply ?? json.message ?? json.text;
        if (replyText) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, content: replyText } : m
            )
          );
        } else {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content:
                      json.error ??
                      "Vayu couldn't reach live guidance right now. Tap Retry to try again.",
                    isError: true,
                  }
                : m
            )
          );
        }
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: accumulated } : m
          )
        );
      }

      if (!accumulated.trim()) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content:
                    "Vayu returned an empty response. Tap Retry to ask again.",
                  isError: true,
                }
              : m
          )
        );
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content:
                  "Network error reaching Vayu. Please check your connection and tap Retry.",
                isError: true,
              }
            : m
        )
      );
    } finally {
      if (activeAbortRef.current === controller) {
        setIsStreaming(false);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleClear = () => {
    activeAbortRef.current?.abort();
    setIsStreaming(false);
    setMessages([]);
    setLastUserPrompt(null);
  };

  const lastMessage = messages[messages.length - 1];
  const showFollowUps =
    !isStreaming &&
    messages.length > 0 &&
    lastMessage?.role === "assistant" &&
    !lastMessage.isError;

  return (
    <div className="fixed bottom-4 right-4 z-50 sm:bottom-6 sm:right-6">
      <AnimatePresence>
        {open && (
          <motion.section
            key="vayu-panel"
            aria-label="Ask Vayu assistant"
            initial={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 0, y: 14, scale: 0.97 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 10, scale: 0.97 }
            }
            transition={{ duration: 0.2 }}
            className="fixed inset-x-3 bottom-20 top-14 z-50 flex flex-col overflow-hidden rounded-2xl border border-[var(--vayu-border)] bg-[var(--vayu-surface)] shadow-2xl sm:static sm:mb-3 sm:h-[540px] sm:w-[400px]"
          >
            {/* Header */}
            <header className="flex items-center justify-between border-b border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] px-4 py-3.5">
              <div className="flex items-center gap-2.5">
                <VayuDostLogo size={34} />
                <div>
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-sm font-semibold text-[var(--vayu-text)]">
                      Vayu
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--vayu-mint)] px-2 py-0.5 text-[10px] font-semibold text-[#1E6042] dark:text-[#6EE7B7]">
                      <Sparkles className="h-2.5 w-2.5" />
                      AI Companion
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--vayu-text-secondary)]">
                    {activeLocation.name}
                    {aqi?.current.cpcb.naqi !== null &&
                    aqi?.current.cpcb.naqi !== undefined
                      ? ` · NAQI ${aqi.current.cpcb.naqi}`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClear}
                    title="Clear conversation"
                    aria-label="Clear conversation"
                    className="rounded-full p-2 text-[var(--vayu-text-secondary)] transition hover:bg-[var(--vayu-mint)] hover:text-[#287A55]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close Ask Vayu"
                  className="rounded-full p-2 text-[var(--vayu-text-secondary)] transition hover:bg-[var(--vayu-surface)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </header>

            {/* Messages & Quick Prompts */}
            <div
              ref={scrollRef}
              className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
            >
              {messages.length === 0 ? (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-[var(--vayu-mint)] p-4 text-sm leading-relaxed text-[#1B4332] dark:text-[#D1EFE0]">
                    Hi! I&apos;m <strong>Vayu</strong>, your clean-air friend for{" "}
                    <strong>{activeLocation.name}</strong>. Ask anything about
                    outdoor play, ventilation, comparing saved cities, or
                    family routines.
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-medium text-[var(--vayu-text-secondary)]">
                      Suggested questions
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {SUGGESTED_QUESTIONS.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => void sendMessage(q)}
                          className="rounded-full border border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] px-3 py-1.5 text-left text-xs font-medium text-[#1E6042] transition hover:border-[#287A55] hover:bg-[var(--vayu-mint)] active:scale-[0.98] dark:text-[#6EE7B7]"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {messages.map((msg) => (
                    <motion.div
                      key={msg.id}
                      initial={
                        prefersReducedMotion ? false : { opacity: 0, y: 6 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.16 }}
                      className={`flex flex-col ${
                        msg.role === "user" ? "items-end" : "items-start"
                      }`}
                    >
                      <div
                        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                          msg.role === "user"
                            ? "bg-[#287A55] text-white"
                            : msg.isError
                              ? "border border-amber-300/60 bg-[var(--vayu-orange)] text-[#7C3A06] dark:text-amber-200"
                              : "bg-[var(--vayu-surface-muted)] text-[var(--vayu-text)]"
                        }`}
                      >
                        {!msg.content ? (
                          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--vayu-text-secondary)]">
                            <span className="flex gap-1">
                              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#287A55] [animation-delay:-0.2s]" />
                              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#287A55] [animation-delay:-0.1s]" />
                              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#287A55]" />
                            </span>
                            Vayu is checking live air...
                          </span>
                        ) : msg.role === "assistant" && !msg.isError ? (
                          <FormattedMessageText text={msg.content} />
                        ) : (
                          <span>{msg.content}</span>
                        )}
                      </div>

                      {msg.isError && lastUserPrompt && (
                        <button
                          type="button"
                          onClick={() => void sendMessage(lastUserPrompt, true)}
                          className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#1E6042] hover:underline dark:text-[#6EE7B7]"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Retry
                        </button>
                      )}
                    </motion.div>
                  ))}

                  {showFollowUps && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {FOLLOWUP_QUESTIONS.map((fq) => (
                        <button
                          key={fq}
                          type="button"
                          onClick={() => void sendMessage(fq)}
                          className="rounded-full border border-[var(--vayu-border)] bg-[var(--vayu-surface)] px-2.5 py-1 text-[11px] font-medium text-[#1E6042] transition hover:border-[#287A55] hover:bg-[var(--vayu-mint)] active:scale-[0.98] dark:text-[#6EE7B7]"
                        >
                          {fq}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 border-t border-[var(--vayu-border)] bg-[var(--vayu-surface)] px-3 py-3"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Vayu about today's air..."
                className="flex-1 rounded-full border border-[var(--vayu-border)] bg-[var(--vayu-surface-muted)] px-4 py-2 text-sm text-[var(--vayu-text)] placeholder:text-[var(--vayu-text-secondary)] focus:border-[#287A55] focus:bg-[var(--vayu-surface)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={input.trim().length === 0}
                aria-label="Send question to Vayu"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#287A55] text-white transition hover:bg-[#206445] active:scale-95 disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Persistent Bottom-Right Floating Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? "Close Ask Vayu" : "Ask Vayu"}
        className="vayu-fab-breathe ml-auto flex items-center gap-2.5 rounded-full bg-[#287A55] px-4 py-3 text-white shadow-lg transition hover:bg-[#206445] active:scale-[0.97]"
      >
        <VayuDostLogo size={24} variant="bare" className="text-white" />
        <span className="text-sm font-semibold tracking-tight">Ask Vayu</span>
      </button>
    </div>
  );
}
