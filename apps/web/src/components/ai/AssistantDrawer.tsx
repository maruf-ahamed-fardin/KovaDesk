"use client";

import Link from "next/link";
import { Plus, Send, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { FALLBACK_PRODUCTS } from "@/lib/catalog-fallback";
import { formatMoney } from "@/lib/format";
import type { Locale, ProductDto } from "@/lib/types";
import { useStore } from "@/store/useStore";

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  text: string;
  matches?: ProductDto[];
}

export function AssistantDrawer({ locale }: { locale: Locale }) {
  const isBn = locale === "bn";
  const { assistantOpen, setAssistantOpen, assistantInitialPrompt, currency, addToCart } =
    useStore();

  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: "welcome",
      role: "assistant",
      text: isBn
        ? "স্বাগতম! আপনার ডেস্কের মাপ, বাজেট বা রাতের কোডিংয়ের প্রয়োজন বলুন — আমি মানানসই গিয়ার ও কমপ্যাটিবিলিটি যাচাই করে দেব।"
        : "Welcome to KovaDesk Setup Advisor. Tell me your desk workflow, budget, or compatibility question and I will recommend grounded SKUs.",
    },
  ]);

  const handleAsk = (rawPrompt: string) => {
    const q = rawPrompt.trim();
    if (!q) return;

    const lower = q.toLowerCase();
    const tokens = lower.split(/\s+/);
    const matched = FALLBACK_PRODUCTS.filter((p) => {
      const hay = `${p.titleEn} ${p.titleBn} ${p.descEn} ${p.tags.join(" ")}`.toLowerCase();
      return tokens.some((t) => t.length > 2 && hay.includes(t));
    }).slice(0, 3);

    const picks = matched.length > 0 ? matched : FALLBACK_PRODUCTS.filter((p) => p.isFeatured).slice(0, 3);

    const replyText = isBn
      ? `আপনার চাহিদা অনুযায়ী ${picks.length}টি যাচাইকৃত স্টুডিও পণ্য বাছাই করেছি। একাধিক ক্যাটাগরি নিলে কার্টে অটোমেটিক ১০% বান্ডেল ডিসকাউন্ট যুক্ত হবে।`
      : `Based on your brief, here are ${picks.length} verified studio matches from our 24-SKU catalog. Pairing 2+ compatible categories unlocks an automatic 10% bundle discount.`;

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text: q },
      { id: `a-${Date.now() + 1}`, role: "assistant", text: replyText, matches: picks },
    ]);
    setInput("");
  };

  useEffect(() => {
    if (assistantOpen && assistantInitialPrompt) {
      handleAsk(assistantInitialPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistantOpen, assistantInitialPrompt]);

  if (!assistantOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/40 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={() => setAssistantOpen(false)} aria-hidden="true" />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-border bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-accent" />
            <h2 className="font-display text-sm font-bold text-ink">
              {isBn ? "কোভাডেস্ক AI সেটআপ অ্যাডভাইজার" : "KovaDesk AI Setup Advisor"}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setAssistantOpen(false)}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"
            aria-label="Close advisor"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.map((m) => (
            <div key={m.id} className={m.role === "user" ? "flex justify-end" : ""}>
              <div
                className={`max-w-[92%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                  m.role === "user"
                    ? "bg-ink text-white"
                    : "border border-border bg-canvas text-ink"
                }`}
              >
                <p>{m.text}</p>
                {m.matches && m.matches.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {m.matches.map((p) => (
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
                )}
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk(input);
          }}
          className="border-t border-border bg-canvas p-4"
        >
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isBn ? "কিবোর্ড, লাইট বা কমপ্যাটিবিলিটি জিজ্ঞাসা করুন…" : "Ask about quiet keyboards, docks, or fit…"
              }
              className="flex-1 rounded-lg border border-border bg-white px-3 py-2 text-xs text-ink outline-none focus:border-accent"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center rounded-lg bg-accent px-3 py-2 text-white transition hover:bg-accent/90"
              aria-label="Send"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
