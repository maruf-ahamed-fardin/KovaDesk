"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  Globe2,
  PackageSearch,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { FALLBACK_PRODUCTS } from "@/lib/catalog-fallback";
import { formatMoney } from "@/lib/format";
import type { Locale } from "@/lib/types";
import { useStore } from "@/store/useStore";

export function CommandPalette({ locale }: { locale: Locale }) {
  const isBn = locale === "bn";
  const router = useRouter();
  const pathname = usePathname();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");

  const { commandOpen, setCommandOpen, currency, setCurrency, openAssistant } = useStore();

  useEffect(() => {
    if (commandOpen) {
      setTimeout(() => inputRef.current?.focus(), 30);
    } else {
      setQuery("");
    }
  }, [commandOpen]);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && commandOpen) setCommandOpen(false);
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [commandOpen, setCommandOpen]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return FALLBACK_PRODUCTS.slice(0, 5);
    const tokens = q.split(/\s+/);
    return FALLBACK_PRODUCTS.filter((p) => {
      const hay = `${p.titleEn} ${p.titleBn} ${p.slug} ${p.tags.join(" ")}`.toLowerCase();
      return tokens.some((t) => hay.includes(t));
    }).slice(0, 6);
  }, [query]);

  if (!commandOpen) return null;

  const go = (href: string) => {
    setCommandOpen(false);
    router.push(href);
  };

  const toggleLocale = () => {
    const next: Locale = locale === "en" ? "bn" : "en";
    const stripped = pathname.replace(/^\/(en|bn)(?=\/|$)/, "");
    setCurrency(next === "bn" ? "BDT" : "USD");
    setCommandOpen(false);
    router.push(`/${next}${stripped || ""}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink/50 px-4 pt-20 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={() => setCommandOpen(false)} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-white shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isBn
                ? "খুঁজুন (EN / বাংলা / Banglish) বা AI-কে প্রশ্ন করুন…"
                : "Search gear (EN / BN / Banglish) or ask AI Advisor…"
            }
            className="flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted-foreground"
          />
          <button
            type="button"
            onClick={() => setCommandOpen(false)}
            className="rounded p-1 text-muted-foreground hover:bg-secondary"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {query.trim().length > 0 && (
            <button
              type="button"
              onClick={() => {
                const q = query.trim();
                setCommandOpen(false);
                openAssistant(q);
              }}
              className="mb-2 flex w-full items-center justify-between rounded-xl border border-accent/25 bg-accent/5 px-3 py-2.5 text-left text-xs font-semibold text-accent hover:bg-accent/10"
            >
              <span className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5" />
                {isBn ? `AI অ্যাডভাইজারকে জিজ্ঞাসা করুন: "${query}"` : `Ask AI Setup Advisor: "${query}"`}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}

          <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {isBn ? "পণ্যসমূহ" : "Products"}
          </p>
          {matches.map((p) => (
            <button
              key={p.slug}
              type="button"
              onClick={() => go(`/${locale}/products/${p.slug}`)}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition hover:bg-secondary"
            >
              <span className="font-semibold text-ink">{isBn ? p.titleBn : p.titleEn}</span>
              <span className="font-mono text-muted-foreground">
                {formatMoney(p.basePriceUsd, p.basePriceBdt, currency)}
              </span>
            </button>
          ))}

          <p className="mt-2 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {isBn ? "দ্রুত অ্যাকশন" : "Quick Actions"}
          </p>
          <div className="grid gap-1 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => go(`/${locale}/builder`)}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink hover:bg-secondary"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-accent" />
              {isBn ? "ডেস্ক কমপ্যাটিবিলিটি বিল্ডার" : "Launch Desk Builder"}
            </button>
            <button
              type="button"
              onClick={() => go(`/${locale}/track`)}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink hover:bg-secondary"
            >
              <PackageSearch className="h-3.5 w-3.5 text-success" />
              {isBn ? "অর্ডার ট্র্যাক করুন" : "Track Public Order"}
            </button>
            <button
              type="button"
              onClick={toggleLocale}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink hover:bg-secondary"
            >
              <Globe2 className="h-3.5 w-3.5 text-ink" />
              {locale === "en" ? "Switch to বাংলা (BDT)" : "Switch to English (USD)"}
            </button>
            <button
              type="button"
              onClick={() => {
                setCurrency(currency === "USD" ? "BDT" : "USD");
                setCommandOpen(false);
              }}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink hover:bg-secondary"
            >
              <span className="font-mono font-bold">{currency === "USD" ? "৳" : "$"}</span>
              {currency === "USD" ? "Switch to BDT (৳)" : "Switch to USD ($)"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
