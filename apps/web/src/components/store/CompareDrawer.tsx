"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeftRight, Trash2, X } from "lucide-react";
import { FALLBACK_PRODUCTS } from "@/lib/catalog-fallback";
import { formatMoney } from "@/lib/format";
import type { Locale } from "@/lib/types";
import { useStore } from "@/store/useStore";

export function CompareDrawer({ locale }: { locale: Locale }) {
  const isBn = locale === "bn";
  const { compareOpen, setCompareOpen, compareSlugs, toggleCompare, clearCompare, currency, addToCart } =
    useStore();

  if (!compareOpen) return null;

  const products = compareSlugs
    .map((slug) => FALLBACK_PRODUCTS.find((p) => p.slug === slug))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const specKeys = Array.from(
    new Set(products.flatMap((p) => Object.keys(p.specsJson))),
  ).sort();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={() => setCompareOpen(false)} aria-hidden="true" />
      <div className="relative z-10 max-h-[88vh] w-full max-w-4xl overflow-hidden rounded-2xl border border-border bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="h-4 w-4 text-accent" />
            <h2 className="font-display text-base font-bold text-ink">
              {isBn ? "সাইড-বাই-সাইড স্পেক তুলনা" : "Side-by-Side Spec Compare"} ({products.length}/3)
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {products.length > 0 && (
              <button
                type="button"
                onClick={clearCompare}
                className="text-xs font-medium text-muted-foreground hover:text-red-600"
              >
                {isBn ? "সব মুছুন" : "Clear all"}
              </button>
            )}
            <button
              type="button"
              onClick={() => setCompareOpen(false)}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-ink"
              aria-label="Close compare"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-auto p-6">
          {products.length < 2 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {isBn
                ? "তুলনা করার জন্য ক্যাটালগ থেকে ২ থেকে ৩টি পণ্য নির্বাচন করুন।"
                : "Select 2 to 3 products from the catalog to compare their specs side by side."}
            </p>
          ) : (
            <table className="w-full min-w-[560px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border">
                  <th className="w-40 pb-4 font-semibold text-muted-foreground">
                    {isBn ? "স্পেসিফিকেশন" : "Specification"}
                  </th>
                  {products.map((p) => (
                    <th key={p.slug} className="px-3 pb-4 align-top">
                      <div className="relative mb-2 aspect-[4/3] overflow-hidden rounded-lg border border-border bg-canvas">
                        <Image
                          src={p.variants[0]?.imageUrl || p.galleryUrls[0]}
                          alt={p.titleEn}
                          fill
                          sizes="220px"
                          className="object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => toggleCompare(p.slug)}
                          className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1 text-muted-foreground hover:text-red-600"
                          aria-label="Remove from compare"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                      <Link
                        href={`/${locale}/products/${p.slug}`}
                        onClick={() => setCompareOpen(false)}
                        className="font-display text-sm font-bold text-ink hover:text-accent"
                      >
                        {isBn ? p.titleBn : p.titleEn}
                      </Link>
                      <p className="mt-1 font-display text-sm font-extrabold text-ink">
                        {formatMoney(p.basePriceUsd, p.basePriceBdt, currency)}
                      </p>
                      <button
                        type="button"
                        onClick={() => addToCart(p)}
                        className="mt-2 w-full rounded-md bg-ink py-1.5 text-[11px] font-semibold text-white hover:bg-ink/90"
                      >
                        {isBn ? "কার্টে যোগ করুন" : "Add to Cart"}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                <tr>
                  <td className="py-2.5 font-medium text-muted-foreground">
                    {isBn ? "রেটিং" : "Verified Rating"}
                  </td>
                  {products.map((p) => (
                    <td key={p.slug} className="px-3 py-2.5 font-semibold text-ink">
                      ★ {p.avgRating.toFixed(1)} ({p.reviewCount})
                    </td>
                  ))}
                </tr>
                {specKeys.map((key) => (
                  <tr key={key}>
                    <td className="py-2.5 font-mono text-[11px] text-muted-foreground">{key}</td>
                    {products.map((p) => (
                      <td key={p.slug} className="px-3 py-2.5 font-medium text-ink">
                        {p.specsJson[key] !== undefined ? String(p.specsJson[key]) : "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
