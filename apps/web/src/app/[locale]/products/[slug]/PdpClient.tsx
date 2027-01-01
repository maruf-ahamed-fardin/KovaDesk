"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  ArrowLeftRight,
  Bell,
  Check,
  CheckCircle2,
  Heart,
  Info,
  ShoppingBag,
  Sparkles,
  Star,
} from "lucide-react";
import { useState } from "react";
import { Product360Viewer } from "@/components/store/Product360Viewer";
import { API_BASE_URL } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import type { Locale, ProductDto } from "@/lib/types";
import { useStore } from "@/store/useStore";

export function PdpClient({ product, locale }: { product: ProductDto; locale: Locale }) {
  const t = useTranslations("pdp");
  const tCat = useTranslations("catalog");
  const isBn = locale === "bn";

  const {
    currency,
    addToCart,
    wishlistSlugs,
    toggleWishlist,
    compareSlugs,
    toggleCompare,
    addStockAlert,
  } = useStore();

  const [variantIdx, setVariantIdx] = useState(0);
  const [added, setAdded] = useState(false);
  const [highlightedReviewIds, setHighlightedReviewIds] = useState<string[]>([]);
  const [alertEmail, setAlertEmail] = useState("");
  const [alertType, setAlertType] = useState<"RESTOCK" | "PRICE_DROP">("RESTOCK");
  const [alertSaved, setAlertSaved] = useState(false);

  const variant = product.variants[variantIdx] ?? product.variants[0];
  const title = isBn ? product.titleBn : product.titleEn;
  const desc = isBn ? product.descBn : product.descEn;
  const alt = isBn ? product.altTextBn : product.altTextEn;
  const priceUsd = product.basePriceUsd + (variant?.priceDeltaUsd ?? 0);
  const priceBdt = product.basePriceBdt + (variant?.priceDeltaBdt ?? 0);
  const available = variant?.availableQty ?? 0;

  const isWishlisted = wishlistSlugs.includes(product.slug);
  const isCompared = compareSlugs.includes(product.slug);

  const gallery = Array.from(
    new Set([variant?.imageUrl, ...product.galleryUrls].filter(Boolean) as string[]),
  );

  const handleAdd = () => {
    if (!variant || available <= 0) return;
    addToCart(product, variant, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
  };

  const handleCiteClick = (ids: string[]) => {
    setHighlightedReviewIds(ids);
    const firstId = ids[0];
    if (firstId) {
      const el = document.getElementById(`review-${firstId}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const handleAlertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alertEmail.trim() || !variant) return;
    addStockAlert(variant.sku, alertEmail.trim(), alertType);
    setAlertSaved(true);
    void fetch(`${API_BASE_URL}/alerts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        variantId: variant.id,
        email: alertEmail.trim(),
        type: alertType,
        currency,
      }),
    }).catch(() => {});
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Link
        href={`/${locale}/products`}
        className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {t("backToCatalog")}
      </Link>

      {/* Main Split */}
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Product360Viewer
            images={gallery}
            alt={alt}
            hasTurntable360={product.hasTurntable360}
            dragHint={t("drag360Hint")}
          />
        </div>

        <div className="flex flex-col lg:col-span-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-mono">{variant?.sku}</span>
            <span className="inline-flex items-center gap-1 font-semibold text-ink">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {product.avgRating.toFixed(1)} ({product.reviewCount})
            </span>
          </div>

          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {title}
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{desc}</p>

          <div className="mt-5 flex items-baseline gap-3">
            <span className="font-display text-3xl font-extrabold text-ink">
              {formatMoney(priceUsd, priceBdt, currency)}
            </span>
            {available > 0 && available <= 4 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
                {tCat("onlyLeft", { count: available })}
              </span>
            ) : available > 0 ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {tCat("inStock")} ({available})
              </span>
            ) : (
              <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-xs font-semibold text-white">
                {tCat("outOfStock")}
                {variant?.restockEta ? ` · ETA ${variant.restockEta.slice(0, 10)}` : ""}
              </span>
            )}
          </div>

          {/* Variant Selector */}
          <div className="mt-6 border-t border-border pt-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("selectVariant")}: <span className="text-ink">{variant?.colorName}</span>
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {product.variants.map((v, idx) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setVariantIdx(idx)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    idx === variantIdx
                      ? "border-ink bg-ink text-white"
                      : "border-border bg-white text-ink hover:border-ink/40"
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-white/40"
                    style={{ backgroundColor: v.colorHex }}
                  />
                  <span>{v.colorName}</span>
                  {v.availableQty === 0 && <span className="text-[10px] opacity-70">(OOS)</span>}
                </button>
              ))}
            </div>
          </div>

          {/* Primary Actions */}
          <div className="mt-6 flex gap-2.5">
            <button
              type="button"
              disabled={available <= 0}
              onClick={handleAdd}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold transition ${
                available <= 0
                  ? "cursor-not-allowed border border-border bg-canvas text-muted-foreground"
                  : added
                    ? "bg-success text-white"
                    : "bg-ink text-white hover:bg-ink/90"
              }`}
            >
              {added ? <Check className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
              {available <= 0 ? tCat("outOfStock") : added ? tCat("added") : tCat("addToCart")}
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product.slug)}
              className={`flex h-12 w-12 items-center justify-center rounded-xl border transition ${
                isWishlisted
                  ? "border-red-200 bg-red-50 text-red-600"
                  : "border-border bg-white text-ink hover:border-ink/40"
              }`}
              aria-label="Toggle wishlist"
            >
              <Heart className={`h-4 w-4 ${isWishlisted ? "fill-current" : ""}`} />
            </button>

            <button
              type="button"
              onClick={() => toggleCompare(product.slug)}
              className={`flex h-12 w-12 items-center justify-center rounded-xl border transition ${
                isCompared
                  ? "border-accent bg-accent text-white"
                  : "border-border bg-white text-ink hover:border-ink/40"
              }`}
              aria-label="Toggle compare"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
          </div>

          {/* Engineering & Compatibility Specs */}
          <div className="mt-7 rounded-2xl border border-border bg-white p-5">
            <h2 className="font-display text-sm font-bold text-ink">{t("compatibilitySpecs")}</h2>
            <dl className="mt-3 divide-y divide-border text-xs">
              {Object.entries(product.specsJson).map(([key, value]) => (
                <div key={key} className="flex items-center justify-between py-2">
                  <dt className="font-mono text-muted-foreground">{key}</dt>
                  <dd className="font-semibold text-ink">{String(value)}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Restock / Price-Drop Alert Box */}
          <div className="mt-5 rounded-2xl border border-border bg-white p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-ink">
              <Bell className="h-4 w-4 text-accent" />
              {t("alertTitle")}
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">{t("alertSubtitle")}</p>
            {alertSaved ? (
              <p className="mt-3 text-xs font-semibold text-success">
                ✓ {isBn ? "অ্যালার্ট সেভ হয়েছে!" : "Alert saved for"} {variant?.sku}
              </p>
            ) : (
              <form onSubmit={handleAlertSubmit} className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  type="email"
                  required
                  value={alertEmail}
                  onChange={(e) => setAlertEmail(e.target.value)}
                  placeholder="you@studio.dev"
                  className="flex-1 rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-ink outline-none focus:border-accent"
                />
                <select
                  value={alertType}
                  onChange={(e) => setAlertType(e.target.value as "RESTOCK" | "PRICE_DROP")}
                  className="rounded-lg border border-border bg-canvas px-2.5 py-2 text-xs text-ink"
                >
                  <option value="RESTOCK">Restock</option>
                  <option value="PRICE_DROP">Price Drop</option>
                </select>
                <button
                  type="submit"
                  className="rounded-lg bg-ink px-3.5 py-2 text-xs font-semibold text-white hover:bg-ink/90"
                >
                  {t("notifyBtn")}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Grounded AI Review Summary with Clickable Citations */}
      {product.reviewSummaryJson && (
        <section className="mt-14 rounded-2xl border border-accent/25 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 font-display text-lg font-bold text-ink">
              <Sparkles className="h-4 w-4 text-accent" />
              {t("reviewSummaryTitle")}
            </h2>
            <span className="text-[11px] text-muted-foreground">
              {isBn
                ? "যেকোনো পয়েন্টে ক্লিক করলে মূল রিভিউ হাইলাইট হবে"
                : "Click any bullet to highlight the cited verified review below"}
            </span>
          </div>

          <div className="mt-5 grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-success">
                {t("buyersLove")}
              </h3>
              <ul className="mt-2.5 space-y-2">
                {product.reviewSummaryJson.buyersLove.map((item, idx) => (
                  <li key={idx}>
                    <button
                      type="button"
                      onClick={() => handleCiteClick(item.sourceReviewIds)}
                      className="flex w-full items-start gap-2 rounded-xl border border-border bg-canvas p-3 text-left text-xs text-ink transition hover:border-success"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                      <span>{isBn ? item.pointBn : item.pointEn}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                {t("thingsToNote")}
              </h3>
              <ul className="mt-2.5 space-y-2">
                {product.reviewSummaryJson.thingsToNote.map((item, idx) => (
                  <li key={idx}>
                    <button
                      type="button"
                      onClick={() => handleCiteClick(item.sourceReviewIds)}
                      className="flex w-full items-start gap-2 rounded-xl border border-border bg-canvas p-3 text-left text-xs text-ink transition hover:border-amber-400"
                    >
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>{isBn ? item.pointBn : item.pointEn}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Verified Customer Reviews */}
      {product.reviews && product.reviews.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-xl font-extrabold text-ink">{t("reviewsTitle")}</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {product.reviews.map((rev) => {
              const isHighlighted = highlightedReviewIds.includes(rev.id);
              return (
                <article
                  key={rev.id}
                  id={`review-${rev.id}`}
                  className={`rounded-2xl border p-5 transition ${
                    isHighlighted
                      ? "border-accent bg-indigo-50/40 ring-2 ring-accent/30"
                      : "border-border bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-ink">{rev.authorName}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                      {"★".repeat(rev.rating)}
                    </span>
                  </div>
                  {rev.title && (
                    <h3 className="mt-2 font-display text-sm font-bold text-ink">{rev.title}</h3>
                  )}
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {rev.comment}
                  </p>
                  {rev.isVerified && (
                    <span className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold text-success">
                      <CheckCircle2 className="h-3 w-3" />
                      Verified Studio Buyer
                    </span>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
