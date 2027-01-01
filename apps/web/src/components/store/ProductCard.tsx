"use client";

import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeftRight, Check, Heart, Plus, RotateCw, Star } from "lucide-react";
import { useState } from "react";
import { formatMoney } from "@/lib/format";
import type { Locale, ProductDto } from "@/lib/types";
import { useStore } from "@/store/useStore";

export function ProductCard({ product, locale }: { product: ProductDto; locale: Locale }) {
  const t = useTranslations("catalog");
  const { currency, addToCart, wishlistSlugs, toggleWishlist, compareSlugs, toggleCompare } =
    useStore();

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [justAdded, setJustAdded] = useState(false);

  const variant = product.variants[selectedIdx] ?? product.variants[0];
  const title = locale === "bn" ? product.titleBn : product.titleEn;
  const alt = locale === "bn" ? product.altTextBn : product.altTextEn;
  const priceUsd = product.basePriceUsd + (variant?.priceDeltaUsd ?? 0);
  const priceBdt = product.basePriceBdt + (variant?.priceDeltaBdt ?? 0);

  const isWishlisted = wishlistSlugs.includes(product.slug);
  const isCompared = compareSlugs.includes(product.slug);
  const available = variant?.availableQty ?? 0;

  const handleQuickAdd = () => {
    if (!variant || available <= 0) return;
    addToCart(product, variant, 1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-white transition hover:border-ink/30">
      <div className="relative aspect-[4/3] overflow-hidden bg-canvas">
        <Link href={`/${locale}/products/${product.slug}`} className="block h-full w-full">
          <Image
            src={variant?.imageUrl || product.galleryUrls[0]}
            alt={alt}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition duration-500 group-hover:scale-[1.03]"
          />
        </Link>

        {/* Top badges */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
          {product.hasTurntable360 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-ink/85 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
              <RotateCw className="h-3 w-3" />
              {t("view360")}
            </span>
          )}
          {available > 0 && available <= 4 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50/95 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
              {t("onlyLeft", { count: available })}
            </span>
          )}
          {available === 0 && (
            <span className="rounded-full bg-slate-900/80 px-2.5 py-0.5 text-[10px] font-semibold text-white">
              {t("outOfStock")}
            </span>
          )}
        </div>

        {/* Wishlist / Compare action buttons */}
        <div className="absolute right-3 top-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => toggleWishlist(product.slug)}
            className={`flex h-8 w-8 items-center justify-center rounded-full border bg-white/90 backdrop-blur transition ${
              isWishlisted
                ? "border-red-200 text-red-500"
                : "border-border text-ink hover:border-ink/40"
            }`}
            aria-label="Toggle wishlist"
          >
            <Heart className={`h-3.5 w-3.5 ${isWishlisted ? "fill-current" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => toggleCompare(product.slug)}
            className={`flex h-8 w-8 items-center justify-center rounded-full border bg-white/90 backdrop-blur transition ${
              isCompared
                ? "border-accent bg-accent text-white"
                : "border-border text-ink hover:border-ink/40"
            }`}
            aria-label={isCompared ? t("comparing") : t("compare")}
            title={isCompared ? t("comparing") : t("compare")}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span className="font-mono">{variant?.sku}</span>
          <span className="inline-flex items-center gap-1 font-medium text-ink">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            {product.avgRating.toFixed(1)} ({product.reviewCount})
          </span>
        </div>

        <Link
          href={`/${locale}/products/${product.slug}`}
          className="mt-1.5 font-display text-base font-bold leading-snug text-ink transition hover:text-accent"
        >
          {title}
        </Link>

        {/* Variant Swatches */}
        {product.variants.length > 1 && (
          <div className="mt-3 flex items-center gap-2">
            {product.variants.map((v, idx) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                title={`${v.colorName} (${v.availableQty > 0 ? "In stock" : "Out of stock"})`}
                className={`h-4 w-4 rounded-full border transition ${
                  idx === selectedIdx ? "scale-110 ring-2 ring-ink ring-offset-1" : "border-border"
                }`}
                style={{ backgroundColor: v.colorHex }}
                aria-label={v.colorName}
              />
            ))}
            <span className="text-[11px] text-muted-foreground">{variant?.colorName}</span>
          </div>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <div>
            <p className="font-display text-lg font-extrabold text-ink">
              {formatMoney(priceUsd, priceBdt, currency)}
            </p>
            {available === 0 && variant?.restockEta && (
              <p className="text-[10px] text-muted-foreground">
                ETA {variant.restockEta.slice(0, 10)}
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={available <= 0}
            onClick={handleQuickAdd}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
              available <= 0
                ? "cursor-not-allowed border border-border bg-canvas text-muted-foreground"
                : justAdded
                  ? "bg-success text-white"
                  : "bg-ink text-white hover:bg-ink/90"
            }`}
          >
            {justAdded ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {available <= 0 ? t("outOfStock") : justAdded ? t("added") : t("addToCart")}
          </button>
        </div>
      </div>
    </article>
  );
}
