"use client";

import Image from "next/image";
import Link from "next/link";
import { Camera, CheckCircle2, Loader2, Plus, Sparkles, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { API_BASE_URL } from "@/lib/api";
import { FALLBACK_PRODUCTS } from "@/lib/catalog-fallback";
import { formatMoney } from "@/lib/format";
import type { Locale, ProductDto } from "@/lib/types";
import { useStore } from "@/store/useStore";

interface VisionResult {
  pipeline: string;
  analysis: {
    deskMaterial: string;
    colorTone: string;
    lightingStatus: string;
    missingItems: string[];
    styleTags: string[];
    summaryEn: string;
    summaryBn: string;
  };
  matches: Array<{
    product: ProductDto;
    reasonEn: string;
    reasonBn: string;
  }>;
}

export function VisualSearchModal({ locale }: { locale: Locale }) {
  const isBn = locale === "bn";
  const fileRef = useRef<HTMLInputElement>(null);
  const { visualSearchOpen, setVisualSearchOpen, currency, addToCart } = useStore();

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VisionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!visualSearchOpen) return null;

  const analyzeFile = async (file: File) => {
    setError(null);
    setResult(null);
    setPreviewUrl(URL.createObjectURL(file));
    setLoading(true);

    try {
      const form = new FormData();
      form.append("image", file);
      const res = await fetch(`${API_BASE_URL}/products/visual-search?locale=${locale}`, {
        method: "POST",
        body: form,
      });
      if (res.ok) {
        const data = (await res.json()) as VisionResult;
        setResult(data);
        setLoading(false);
        return;
      }
    } catch {
      // Graceful local 2-step preview when API is offline
    }

    const fallbackMatches = [
      "halo-asym-monitor-light-bar",
      "monolith-75-silent-keyboard",
      "wool-felt-desk-mat-xl",
      "tidy-magnetic-cable-spine",
    ]
      .map((slug) => FALLBACK_PRODUCTS.find((p) => p.slug === slug))
      .filter((p): p is ProductDto => Boolean(p))
      .map((product) => ({
        product,
        reasonEn: "Matched to warm minimalist studio tone and glare-free task upgrade.",
        reasonBn: "মিনিমালিস্ট স্টুডিও ডেস্ক ও গ্লেয়ার-ফ্রি আপগ্রেডের সাথে মানানসই।",
      }));

    setResult({
      pipeline: "local-preview-2step",
      analysis: {
        deskMaterial: "walnut",
        colorTone: "dark-warm",
        lightingStatus: "dim-needs-task-light",
        missingItems: ["monitor light bar", "acoustic wool mat", "under-desk cable tray"],
        styleTags: ["minimalist", "coding", "studio"],
        summaryEn:
          "Warm minimalist desk detected — adding asymmetric screen lighting, acoustic wool felt, and a quiet 75% keyboard elevates both ergonomics and calm focus.",
        summaryBn:
          "ওয়ার্ম মিনিমালিস্ট ডেস্ক শনাক্ত হয়েছে — অ্যাসিমেট্রিক মনিটর লাইট বার, উল ফেল্ট ম্যাট ও সাইলেন্ট কিবোর্ড আপনার সেটআপে দারুণ মানাবে।",
      },
      matches: fallbackMatches,
    });
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs">
      <div
        className="fixed inset-0"
        onClick={() => setVisualSearchOpen(false)}
        aria-hidden="true"
      />
      <div className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-accent" />
            <h2 className="font-display text-base font-bold text-ink">
              {isBn ? "ভিজুয়াল ডেস্ক সার্চ (২-স্টেপ Gemini Vision)" : "Visual Desk Search (2-Step Vision)"}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setVisualSearchOpen(false)}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div
            onClick={() => fileRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-canvas px-6 py-8 text-center transition hover:border-accent"
          >
            <Upload className="h-7 w-7 text-accent" />
            <p className="mt-2 font-display text-sm font-bold text-ink">
              {isBn ? "আপনার ডেস্কের ছবি আপলোড করুন" : "Upload a photo of your desk setup"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              JPEG, PNG, WebP (max 5 MB) ·{" "}
              {isBn
                ? "AI ডেস্কের রঙ, আলো ও অনুপস্থিত গিয়ার বিশ্লেষণ করবে"
                : "AI analyzes finish tone, lighting gaps & recommends grounded SKUs"}
            </p>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void analyzeFile(f);
              }}
            />
          </div>

          {previewUrl && (
            <div className="relative h-44 overflow-hidden rounded-xl border border-border bg-canvas">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewUrl} alt="Uploaded desk preview" className="h-full w-full object-cover" />
              {loading && (
                <div className="absolute inset-0 flex items-center justify-center gap-2 bg-ink/60 text-xs font-semibold text-white backdrop-blur-xs">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {isBn ? "Gemini Vision বিশ্লেষণ করছে…" : "Analyzing desk geometry & lighting…"}
                </div>
              )}
            </div>
          )}

          {error && <p className="text-xs font-medium text-red-600">{error}</p>}

          {result && (
            <div className="space-y-4">
              <div className="rounded-xl border border-accent/25 bg-indigo-50/40 p-4">
                <div className="flex items-center gap-1.5 text-xs font-bold text-accent">
                  <Sparkles className="h-3.5 w-3.5" />
                  {isBn ? "ডেস্ক বিশ্লেষণ" : "Desk Analysis"}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-ink">
                  {isBn ? result.analysis.summaryBn : result.analysis.summaryEn}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="rounded-full bg-white px-2.5 py-0.5 font-medium text-ink ring-1 ring-border">
                    Material: {result.analysis.deskMaterial}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 font-medium text-ink ring-1 ring-border">
                    Tone: {result.analysis.colorTone}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 font-medium text-ink ring-1 ring-border">
                    Light: {result.analysis.lightingStatus}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-bold text-ink">
                  {isBn ? "প্রস্তাবিত স্টুডিও আপগ্রেড" : "Grounded Upgrade Recommendations"}
                </p>
                {result.matches.map((m) => (
                  <div
                    key={m.product.slug}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-white p-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-canvas">
                        <Image
                          src={m.product.variants[0]?.imageUrl || m.product.galleryUrls[0]}
                          alt={m.product.titleEn}
                          fill
                          sizes="56px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <Link
                          href={`/${locale}/products/${m.product.slug}`}
                          onClick={() => setVisualSearchOpen(false)}
                          className="block truncate font-display text-xs font-bold text-ink hover:text-accent"
                        >
                          {isBn ? m.product.titleBn : m.product.titleEn}
                        </Link>
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-success">
                          <CheckCircle2 className="h-3 w-3 shrink-0" />
                          <span className="truncate">{isBn ? m.reasonBn : m.reasonEn}</span>
                        </p>
                        <p className="mt-0.5 text-xs font-bold text-ink">
                          {formatMoney(m.product.basePriceUsd, m.product.basePriceBdt, currency)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => addToCart(m.product)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-ink px-3 py-2 text-xs font-semibold text-white hover:bg-ink/90"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {isBn ? "যোগ" : "Add"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
