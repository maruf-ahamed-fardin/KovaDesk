"use client";

import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  Loader2,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Wrench,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { VoiceInput } from "@/components/ai/VoiceInput";
import { useAssistantStream } from "@/hooks/useAssistantStream";
import { formatMoney } from "@/lib/format";
import type { Locale, ProductDto } from "@/lib/types";
import { useStore } from "@/store/useStore";

const STARTERS_EN = [
  "Quiet keyboard for late night coding under ৳20,000",
  "Compare Monolith 75 vs Kova Tactile 65",
  "Warm glare-free monitor light for walnut desk",
];

const STARTERS_BN = [
  "rat e coding er jonno quiet keyboard under 20000",
  "ছোট ডেস্কের জন্য ওয়ার্ম এলইডি লাইট বার",
  "WELCOME10 কুপন অ্যাপ্লাই করো",
];

export function AssistantDrawer({ locale }: { locale: Locale }) {
  const isBn = locale === "bn";
  const {
    assistantOpen,
    setAssistantOpen,
    assistantInitialPrompt,
    setVisualSearchOpen,
    currency,
    addToCart,
  } = useStore();

  const { messages, isStreaming, activeTool, sendMessage, abort, resetSession } =
    useAssistantStream(locale);
  const [input, setInput] = useState("");
  const [lastConsumedPrompt, setLastConsumedPrompt] = useState("");

  useEffect(() => {
    if (
      assistantOpen &&
      assistantInitialPrompt &&
      assistantInitialPrompt !== lastConsumedPrompt
    ) {
      setLastConsumedPrompt(assistantInitialPrompt);
      void sendMessage(assistantInitialPrompt);
    }
  }, [assistantOpen, assistantInitialPrompt, lastConsumedPrompt, sendMessage]);

  if (!assistantOpen) return null;

  const starters = isBn ? STARTERS_BN : STARTERS_EN;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    const text = input;
    setInput("");
    void sendMessage(text);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/40 backdrop-blur-xs">
      <div
        className="fixed inset-0"
        onClick={() => setAssistantOpen(false)}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-border bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-accent" />
            <div>
              <h2 className="font-display text-sm font-bold text-ink">
                {isBn ? "কোভাডেস্ক AI সেটআপ অ্যাডভাইজার" : "KovaDesk AI Setup Advisor"}
              </h2>
              <p className="text-[10px] text-muted-foreground">
                SSE Tool-Calling · Guardrailed · EN / বাংলা / Banglish
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={resetSession}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"
              title="New session"
              aria-label="New session"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setAssistantOpen(false)}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"
              aria-label="Close advisor"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Starter Chips */}
        {messages.length <= 1 && (
          <div className="flex flex-wrap gap-1.5 border-b border-border bg-canvas px-4 py-3">
            {starters.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void sendMessage(s)}
                className="rounded-full border border-border bg-white px-2.5 py-1 text-[11px] font-medium text-ink transition hover:border-accent hover:text-accent"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* Streamed Messages */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.map((m) => (
            <div key={m.id} className={m.role === "user" ? "flex justify-end" : ""}>
              <div
                className={`max-w-[94%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                  m.role === "user"
                    ? "bg-ink text-white"
                    : "border border-border bg-canvas text-ink"
                }`}
              >
                {m.toolsUsed && m.toolsUsed.length > 0 && (
                  <div className="mb-2 flex flex-wrap gap-1">
                    {m.toolsUsed.map((tool, i) => (
                      <span
                        key={`${tool}-${i}`}
                        className="inline-flex items-center gap-1 rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-accent ring-1 ring-border"
                      >
                        <Wrench className="h-2.5 w-2.5" />
                        {tool}
                      </span>
                    ))}
                  </div>
                )}

                <p className="whitespace-pre-wrap">
                  {m.text || (m.streaming ? "Thinking…" : "")}
                </p>

                {/* Inline Rich UI Cards */}
                {m.cards?.map((card, cIdx) => {
                  if (card.cardType === "products" && Array.isArray(card.payload)) {
                    const prods = card.payload as ProductDto[];
                    return (
                      <div key={cIdx} className="mt-3 space-y-2">
                        {prods.slice(0, 4).map((p) => (
                          <div
                            key={p.slug}
                            className="flex items-center justify-between gap-2 rounded-xl border border-border bg-white p-2.5"
                          >
                            <div className="min-w-0">
                              <Link
                                href={`/${locale}/products/${p.slug}`}
                                onClick={() => setAssistantOpen(false)}
                                className="block truncate font-semibold text-ink hover:text-accent"
                              >
                                {isBn ? p.titleBn : p.titleEn}
                              </Link>
                              <p className="text-[11px] text-muted-foreground">
                                {formatMoney(p.basePriceUsd, p.basePriceBdt, currency)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => addToCart(p)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-md bg-ink px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-ink/90"
                            >
                              <Plus className="h-3 w-3" />
                              {isBn ? "যোগ" : "Add"}
                            </button>
                          </div>
                        ))}
                      </div>
                    );
                  }

                  if (card.cardType === "cart") {
                    return (
                      <div
                        key={cIdx}
                        className="mt-2.5 flex items-center gap-2 rounded-xl border border-success/30 bg-teal-50/70 p-2.5 text-[11px] font-semibold text-success"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        {isBn ? "কার্ট আপডেট হয়েছে!" : "Cart updated via verified server mutation."}
                      </div>
                    );
                  }

                  return null;
                })}
              </div>
            </div>
          ))}

          {activeTool && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/5 px-3 py-1 font-mono text-[11px] text-accent">
              <Loader2 className="h-3 w-3 animate-spin" />
              Running {activeTool}…
            </div>
          )}
        </div>

        {/* Input Bar with Voice & Desk Photo shortcuts */}
        <form onSubmit={handleSubmit} className="border-t border-border bg-canvas p-3.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setAssistantOpen(false);
                setVisualSearchOpen(true);
              }}
              className="inline-flex items-center justify-center rounded-lg border border-border bg-white px-2.5 py-2 text-ink transition hover:bg-secondary"
              title="Upload desk photo"
              aria-label="Upload desk photo"
            >
              <Camera className="h-3.5 w-3.5 text-accent" />
            </button>

            <VoiceInput
              locale={locale}
              onTranscript={(txt) => {
                setInput(txt);
                void sendMessage(txt);
              }}
            />

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isBn
                  ? "কিবোর্ড, লাইট বা কমপ্যাটিবিলিটি জিজ্ঞাসা করুন…"
                  : "Ask about quiet gear, clamp fit, or coupons…"
              }
              className="flex-1 rounded-lg border border-border bg-white px-3 py-2 text-xs text-ink outline-none focus:border-accent"
            />

            {isStreaming ? (
              <button
                type="button"
                onClick={abort}
                className="inline-flex items-center justify-center rounded-lg bg-red-600 px-3 py-2 text-white hover:bg-red-700"
                aria-label="Stop"
              >
                <Square className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="submit"
                className="inline-flex items-center justify-center rounded-lg bg-accent px-3 py-2 text-white transition hover:bg-accent/90"
                aria-label="Send"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </form>
      </aside>
    </div>
  );
}
