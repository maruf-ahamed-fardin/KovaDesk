"use client";

import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Zap,
} from "lucide-react";
import { useMemo, useState } from "react";
import { evaluateSetupCompatibility } from "@/lib/compatibility";
import { formatMoney } from "@/lib/format";
import type { Locale, ProductDto, SetupPresetDto } from "@/lib/types";
import { useStore } from "@/store/useStore";

interface BuilderSlot {
  id: string;
  labelEn: string;
  labelBn: string;
  options: ProductDto[];
}

export function BuilderClient({
  products,
  presets,
  locale,
}: {
  products: ProductDto[];
  presets: SetupPresetDto[];
  locale: Locale;
}) {
  const t = useTranslations("builder");
  const isBn = locale === "bn";
  const { currency, addToCart, setCartOpen } = useStore();

  const slots: BuilderSlot[] = useMemo(
    () => [
      {
        id: "desk",
        labelEn: "1. Desk Surface",
        labelBn: "১. ডেস্ক সারফেস",
        options: products.filter(
          (p) => p.category === "DESKS_AND_ARMS" && p.specsJson.deskThicknessMm !== undefined,
        ),
      },
      {
        id: "arm",
        labelEn: "2. Monitor Arm / Stand",
        labelBn: "২. মনিটর আর্ম / স্ট্যান্ড",
        options: products.filter(
          (p) => p.category === "DESKS_AND_ARMS" && p.specsJson.deskThicknessMm === undefined,
        ),
      },
      {
        id: "lighting",
        labelEn: "3. Task Lighting",
        labelBn: "৩. টাস্ক লাইটিং",
        options: products.filter((p) => p.category === "TASK_LIGHTING"),
      },
      {
        id: "input",
        labelEn: "4. Mechanical Gear",
        labelBn: "৪. মেকানিক্যাল গিয়ার",
        options: products.filter((p) => p.category === "MECHANICAL_GEAR"),
      },
      {
        id: "power",
        labelEn: "5. Dock / Charger",
        labelBn: "৫. ডক / চার্জার",
        options: products.filter((p) => p.category === "DOCKS_AND_POWER"),
      },
    ],
    [products],
  );

  const [selectedSlugs, setSelectedSlugs] = useState<Record<string, string>>({
    desk: "kova-walnut-standing-desk-140",
    arm: "axis-pro-monitor-arm-single",
    lighting: "halo-asym-monitor-light-bar",
    input: "monolith-75-silent-keyboard",
    power: "volt-140w-gan-charger",
  });

  const selectedProducts = useMemo(
    () =>
      Object.values(selectedSlugs)
        .filter(Boolean)
        .map((slug) => products.find((p) => p.slug === slug))
        .filter((p): p is ProductDto => Boolean(p)),
    [selectedSlugs, products],
  );

  const report = useMemo(
    () =>
      evaluateSetupCompatibility(
        selectedProducts.map((p) => {
          const v = p.variants[0];
          return {
            variantId: v?.id ?? p.id,
            sku: v?.sku ?? p.slug,
            slug: p.slug,
            titleEn: p.titleEn,
            titleBn: p.titleBn,
            category: p.category,
            colorName: v?.colorName ?? "Obsidian",
            finish: v?.finish ?? "matte",
            specsJson: p.specsJson,
          };
        }),
      ),
    [selectedProducts],
  );

  const subtotalUsd = selectedProducts.reduce((s, p) => s + p.basePriceUsd, 0);
  const subtotalBdt = selectedProducts.reduce((s, p) => s + p.basePriceBdt, 0);
  const factor = report.bundleEligible ? 0.9 : 1;

  const loadPreset = (preset: SetupPresetDto) => {
    const next: Record<string, string> = { desk: "", arm: "", lighting: "", input: "", power: "" };
    for (const item of preset.items) {
      for (const slot of slots) {
        if (slot.options.some((o) => o.slug === item.productSlug) && !next[slot.id]) {
          next[slot.id] = item.productSlug;
        }
      }
    }
    setSelectedSlugs(next);
  };

  const addAllToCart = () => {
    for (const p of selectedProducts) {
      addToCart(p);
    }
    setCartOpen(true);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="max-w-3xl">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent">
          <Sparkles className="h-3.5 w-3.5" />
          {isBn ? "লাইভ স্পেক ভেরিফিকেশন ইঞ্জিন" : "Live Spec Verification Engine"}
        </span>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink">
          {t("title")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      {/* Quick Preset Pills */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-muted-foreground">
          {isBn ? "দ্রুত প্রিসেট লোড:" : "Load preset:"}
        </span>
        {presets.map((preset) => (
          <button
            key={preset.slug}
            type="button"
            onClick={() => loadPreset(preset)}
            className="rounded-full border border-border bg-white px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-ink"
          >
            {isBn ? preset.titleBn : preset.titleEn}
          </button>
        ))}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Hardware Slot Pickers */}
        <div className="space-y-4 lg:col-span-7">
          {slots.map((slot) => (
            <div key={slot.id} className="rounded-2xl border border-border bg-white p-5">
              <div className="flex items-center justify-between">
                <label className="font-display text-sm font-bold text-ink">
                  {isBn ? slot.labelBn : slot.labelEn}
                </label>
                {selectedSlugs[slot.id] && (
                  <button
                    type="button"
                    onClick={() => setSelectedSlugs((s) => ({ ...s, [slot.id]: "" }))}
                    className="text-[11px] text-muted-foreground hover:text-red-600"
                  >
                    {isBn ? "বাদ দিন" : "Clear"}
                  </button>
                )}
              </div>
              <select
                value={selectedSlugs[slot.id] ?? ""}
                onChange={(e) =>
                  setSelectedSlugs((prev) => ({ ...prev, [slot.id]: e.target.value }))
                }
                className="mt-3 w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-xs font-medium text-ink outline-none focus:border-accent"
              >
                <option value="">{isBn ? "— নির্বাচন করা হয়নি —" : "— None selected —"}</option>
                {slot.options.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {isBn ? p.titleBn : p.titleEn} ({formatMoney(p.basePriceUsd, p.basePriceBdt, currency)})
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>

        {/* Live Compatibility Scorecard */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 rounded-2xl border border-border bg-white p-6">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t("scoreLabel")}
                </p>
                <p className="mt-1 font-display text-4xl font-extrabold text-ink">
                  {report.score}
                  <span className="text-base font-medium text-muted-foreground">/100</span>
                </p>
              </div>
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                  report.overallStatus === "fail"
                    ? "bg-red-50 text-red-600"
                    : report.overallStatus === "warn"
                      ? "bg-amber-50 text-amber-600"
                      : "bg-teal-50 text-success"
                }`}
              >
                {report.overallStatus === "fail" ? (
                  <AlertTriangle className="h-6 w-6" />
                ) : (
                  <ShieldCheck className="h-6 w-6" />
                )}
              </div>
            </div>

            {/* Physical & Power Meters */}
            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-border bg-canvas p-3">
                <p className="text-[11px] text-muted-foreground">
                  {isBn ? "ডেস্ক / ক্ল্যাম্প" : "Desk / Clamp"}
                </p>
                <p className="mt-1 font-mono font-bold text-ink">
                  {report.metrics.deskThicknessMm ?? "—"}mm / max{" "}
                  {report.metrics.maxClampRequiredMm ?? "—"}mm
                </p>
              </div>
              <div className="rounded-xl border border-border bg-canvas p-3">
                <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Zap className="h-3 w-3 text-accent" />
                  {isBn ? "পাওয়ার বাজেট" : "USB-C Budget"}
                </p>
                <p className="mt-1 font-mono font-bold text-ink">
                  {report.metrics.totalPowerSupplyW}W / {report.metrics.totalPowerDrawW}W draw
                </p>
              </div>
            </div>

            {/* Individual Check Badges */}
            <ul className="mt-4 space-y-2">
              {report.checks.map((chk) => (
                <li
                  key={chk.code}
                  className={`rounded-xl border p-3 text-xs ${
                    chk.status === "fail"
                      ? "border-red-200 bg-red-50/70 text-red-900"
                      : chk.status === "warn"
                        ? "border-amber-200 bg-amber-50/70 text-amber-900"
                        : "border-border bg-canvas text-ink"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    {chk.status === "fail" ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                    )}
                    {isBn ? chk.titleBn : chk.titleEn}
                  </div>
                  <p className="mt-1 text-[11px] opacity-90">
                    {isBn ? chk.detailBn : chk.detailEn}
                  </p>
                </li>
              ))}
            </ul>

            {/* Bundle Pricing & Add CTA */}
            <div className="mt-5 border-t border-border pt-4">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  {selectedProducts.length} {isBn ? "টি পণ্য নির্বাচিত" : "pieces selected"}
                </span>
                <div>
                  <span className="font-display text-2xl font-extrabold text-ink">
                    {formatMoney(subtotalUsd * factor, subtotalBdt * factor, currency)}
                  </span>
                  {report.bundleEligible && (
                    <span className="ml-2 text-xs text-muted-foreground line-through">
                      {formatMoney(subtotalUsd, subtotalBdt, currency)}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={selectedProducts.length === 0}
                onClick={addAllToCart}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-ink py-3 text-xs font-semibold text-white transition hover:bg-ink/90 disabled:opacity-50"
              >
                <ShoppingBag className="h-4 w-4" />
                {t("addAllBundle")} {report.bundleEligible ? "(10% Off)" : ""}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
