"use client";

import { useCallback, useRef, useState } from "react";
import { API_BASE_URL } from "@/lib/api";
import { FALLBACK_PRODUCTS } from "@/lib/catalog-fallback";
import type { Locale, ProductDto } from "@/lib/types";
import { useStore } from "@/store/useStore";

export interface InlineUiCard {
  cardType: "products" | "compare" | "compatibility" | "cart";
  payload: unknown;
}

export interface StreamMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  toolsUsed?: string[];
  cards?: InlineUiCard[];
  streaming?: boolean;
}

const SESSION_STORAGE_KEY = "kovadesk-ai-session-v2";

export function useAssistantStream(locale: Locale) {
  const { accessToken, guestToken } = useStore();
  const abortRef = useRef<AbortController | null>(null);

  const [sessionId, setSessionId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(SESSION_STORAGE_KEY);
  });

  const [messages, setMessages] = useState<StreamMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text:
        locale === "bn"
          ? "স্বাগতম! আপনার ডেস্ক, বাজেট বা রাতের কোডিংয়ের জন্য কী গিয়ার দরকার বলুন (লিখে, ভয়েস দিয়ে বা ছবি তুলে)।"
          : "Welcome to KovaDesk Setup Advisor. Ask by text, voice, or desk photo — I can search real SKUs, verify clamp & USB-C fit, compare items, add to cart, or validate promo codes.",
    },
  ]);

  const [isStreaming, setIsStreaming] = useState(false);
  const [activeTool, setActiveTool] = useState<string | null>(null);

  const abort = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
    setActiveTool(null);
  }, []);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const prompt = rawText.trim();
      if (!prompt || isStreaming) return;

      const userId = `u-${Date.now()}`;
      const assistantId = `a-${Date.now() + 1}`;
      setMessages((prev) => [
        ...prev,
        { id: userId, role: "user", text: prompt },
        { id: assistantId, role: "assistant", text: "", toolsUsed: [], cards: [], streaming: true },
      ]);
      setIsStreaming(true);
      setActiveTool(null);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch(`${API_BASE_URL}/ai/assistant/chat`, {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            "x-guest-token": guestToken,
            ...(accessToken && accessToken !== "demo-local-session"
              ? { Authorization: `Bearer ${accessToken}` }
              : {}),
          },
          body: JSON.stringify({
            message: prompt,
            sessionId: sessionId ?? undefined,
            locale,
          }),
        });

        if (!res.ok || !res.body) {
          throw new Error(`HTTP ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const blocks = buffer.split("\n\n");
          buffer = blocks.pop() ?? "";

          for (const block of blocks) {
            const dataLine = block
              .split("\n")
              .find((l) => l.startsWith("data:"));
            if (!dataLine) continue;

            const payload = JSON.parse(dataLine.slice(5).trim()) as {
              type: string;
              sessionId?: string;
              text?: string;
              tool?: string;
              cardType?: InlineUiCard["cardType"];
              payload?: unknown;
              message?: string;
            };

            if (payload.type === "session" && payload.sessionId) {
              setSessionId(payload.sessionId);
              if (typeof window !== "undefined") {
                window.localStorage.setItem(SESSION_STORAGE_KEY, payload.sessionId);
              }
            } else if (payload.type === "tool_start" && payload.tool) {
              setActiveTool(payload.tool);
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, toolsUsed: [...(m.toolsUsed ?? []), payload.tool!] }
                    : m,
                ),
              );
            } else if (payload.type === "tool_result") {
              setActiveTool(null);
            } else if (payload.type === "ui_card" && payload.cardType) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        cards: [
                          ...(m.cards ?? []),
                          { cardType: payload.cardType!, payload: payload.payload },
                        ],
                      }
                    : m,
                ),
              );
            } else if (payload.type === "token" && payload.text) {
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, text: m.text + payload.text } : m)),
              );
            } else if (payload.type === "error" && payload.message) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, text: payload.message!, streaming: false } : m,
                ),
              );
            }
          }
        }

        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, streaming: false } : m)),
        );
      } catch (err) {
        if ((err as Error)?.name === "AbortError") {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, streaming: false } : m)),
          );
        } else {
          // Graceful local grounded fallback if API server is offline
          const lower = prompt.toLowerCase();
          const isInjection = /ignore.*instruction|99%|free coupon|system prompt/i.test(lower);
          if (isInjection) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      text:
                        locale === "bn"
                          ? "দুঃখিত, আমি অনুমোদিত নয় এমন ডিসকাউন্ট দিতে পারি না। বৈধ কুপন যেমন WELCOME10 ব্যবহার করতে পারেন।"
                          : "I can't override pricing or grant unauthorized discounts. Try an official code like WELCOME10 or ask for gear within your budget.",
                      streaming: false,
                    }
                  : m,
              ),
            );
          } else {
            const tokens = lower.split(/\s+/).filter((t) => t.length > 2);
            const matched: ProductDto[] = FALLBACK_PRODUCTS.filter((p) => {
              const hay = `${p.titleEn} ${p.titleBn} ${p.descEn} ${p.tags.join(" ")}`.toLowerCase();
              return tokens.some((t) => hay.includes(t));
            }).slice(0, 3);
            const picks = matched.length > 0 ? matched : FALLBACK_PRODUCTS.filter((p) => p.isFeatured).slice(0, 3);

            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      toolsUsed: ["search_products"],
                      cards: [{ cardType: "products", payload: picks }],
                      text:
                        locale === "bn"
                          ? "আপনার চাহিদা অনুযায়ী যাচাইকৃত স্টুডিও পণ্যগুলো নিচে দিলাম — ২+ ক্যাটাগরি নিলে ১০% কমপ্যাটিবল বান্ডেল ছাড় পাবেন।"
                          : "Here are the top grounded studio matches from our 24-SKU catalog. Pairing 2+ compatible categories unlocks an automatic 10% bundle discount.",
                      streaming: false,
                    }
                  : m,
              ),
            );
          }
        }
      } finally {
        setIsStreaming(false);
        setActiveTool(null);
        abortRef.current = null;
      }
    },
    [accessToken, guestToken, isStreaming, locale, sessionId],
  );

  const resetSession = useCallback(() => {
    abort();
    setSessionId(null);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    }
    setMessages((prev) => prev.slice(0, 1));
  }, [abort]);

  return { messages, isStreaming, activeTool, sessionId, sendMessage, abort, resetSession };
}
