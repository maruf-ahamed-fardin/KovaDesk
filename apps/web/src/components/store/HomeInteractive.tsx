"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { CheckCircle2, Send, Sparkles } from "lucide-react";
import { useState } from "react";
import { formatMoney } from "@/lib/format";
import type { Locale, SetupPresetDto } from "@/lib/types";
import { useStore } from "@/store/useStore";

export function AiPromptStrip({ locale }: { locale: Locale }) {
  const t = useTranslations("home");
  const { openAssistant } = useStore();
  const [prompt, setPrompt] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    openAssistant(prompt.trim() || "Quiet mechanical keyboard + warm light bar under ৳15,000");
    setPrompt("");
  };

  return (
    <div className="rounded-2xl border border-accent/25 bg-white p-6 shadow-xs sm:p-7">
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
        <div className="max-w-xl">
          <div className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent">
            <Sparkles className="h-3.5 w-3.5" />
            {t("aiTag")}
          </div>
          <h2 className="font-display text-xl font-bold text-ink">{t("aiTitle")}</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {locale === "bn"
              ? "ইংরেজি, বাংলা বা বাংলিশে লিখুন — গ্রাউন্ডেড SKU, কমপ্যাটিবিলিটি যাচাই ও ১০% বান্ডেল ডিসকাউন্ট পান।"
              : "Ask in English, Bengali, or Banglish — get grounded SKUs, clamp & wattage verification, and automatic 10% bundle discounts."}
          </p>
        </div>

        <form onSubmit={submit} className="flex w-full max-w-md gap-2">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={t("aiPlaceholder")}
            className="flex-1 rounded-xl border border-border bg-canvas px-4 py-2.5 text-xs text-ink outline-none focus:border-accent"
          />
          <button
            type="submit"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-accent/90"
          >
            <Send className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t("aiCta")}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

export function SetupPresetsGrid({
  presets,
  locale,
}: {
  presets: SetupPresetDto[];
  locale: Locale;
}) {
  const t = useTranslations("home");
  const isBn = locale === "bn";
  const { currency, addPresetBundle } = useStore();

  return (
    <div className="grid gap-5 md:grid-cols-2">
      {presets.map((preset) => (
        <article
          key={preset.slug}
          className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-white transition hover:border-ink/30"
        >
          <div className="relative h-48 overflow-hidden bg-canvas">
            <Image
              src={preset.heroImageUrl}
              alt={isBn ? preset.titleBn : preset.titleEn}
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover transition duration-500 group-hover:scale-[1.03]"
            />
            <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-success px-2.5 py-1 text-[11px] font-semibold text-white">
              <CheckCircle2 className="h-3 w-3" />
              {preset.bundleDiscountPct}% {isBn ? "বান্ডেল ছাড়" : "Bundle Savings"}
            </span>
          </div>

          <div className="flex flex-1 flex-col p-5">
            <h3 className="font-display text-lg font-bold text-ink">
              {isBn ? preset.titleBn : preset.titleEn}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              {isBn ? preset.descBn : preset.descEn}
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {preset.items.map((item) => (
                <span
                  key={item.sku}
                  className="rounded-md border border-border bg-canvas px-2 py-0.5 text-[11px] text-ink"
                >
                  {isBn ? item.titleBn : item.titleEn}
                </span>
              ))}
            </div>

            <div className="mt-auto flex items-center justify-between gap-3 pt-5">
              <div>
                <span className="font-display text-lg font-extrabold text-ink">
                  {formatMoney(preset.bundlePriceUsd, preset.bundlePriceBdt, currency)}
                </span>
                <span className="ml-2 text-xs text-muted-foreground line-through">
                  {formatMoney(preset.subtotalUsd, preset.subtotalBdt, currency)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => addPresetBundle(preset.slug)}
                className="rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-white transition hover:bg-ink/90"
              >
                {t("addBundle")}
              </button>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
