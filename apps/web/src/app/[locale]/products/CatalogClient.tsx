"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeftRight, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { useMemo } from "react";
import { ProductCard } from "@/components/store/ProductCard";
import type { Locale, ProductCategory, ProductDto } from "@/lib/types";
import { useStore } from "@/store/useStore";

const CATEGORIES: Array<ProductCategory | "ALL"> = [
  "ALL",
  "DESKS_AND_ARMS",
  "TASK_LIGHTING",
  "MECHANICAL_GEAR",
  "DOCKS_AND_POWER",
];

const FINISH_OPTIONS = ["", "obsidian", "walnut", "slate", "silver", "white", "felt"];

export function CatalogClient({
  initialProducts,
  locale,
}: {
  initialProducts: ProductDto[];
  locale: Locale;
}) {
  const t = useTranslations("catalog");
  const tCat = useTranslations("categories");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { currency, compareSlugs, setCompareOpen } = useStore();

  const q = searchParams.get("q") ?? "";
  const category = (searchParams.get("category") ?? "ALL") as ProductCategory | "ALL";
  const color = searchParams.get("color") ?? "";
  const inStockOnly = searchParams.get("inStock") === "true";
  const maxPrice = searchParams.get("max") ?? "";
  const sort = (searchParams.get("sort") ?? "featured") as
    | "featured"
    | "price_asc"
    | "price_desc"
    | "newest";

  const updateParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams.toString());
    if (!value || value === "ALL" || value === "false") {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const resetFilters = () => {
    router.replace(pathname, { scroll: false });
  };

  const filtered = useMemo(() => {
    let list = [...initialProducts];
    if (category !== "ALL") {
      list = list.filter((p) => p.category === category);
    }
    if (q.trim()) {
      const tokens = q.toLowerCase().trim().split(/\s+/);
      list = list.filter((p) => {
        const hay = `${p.titleEn} ${p.titleBn} ${p.descEn} ${p.descBn} ${p.slug} ${p.tags.join(" ")}`.toLowerCase();
        return tokens.some((tk) => hay.includes(tk));
      });
    }
    if (color) {
      const c = color.toLowerCase();
      list = list.filter((p) =>
        p.variants.some(
          (v) => v.colorName.toLowerCase().includes(c) || v.finish.toLowerCase().includes(c),
        ),
      );
    }
    if (inStockOnly) {
      list = list.filter((p) => p.totalAvailableStock > 0);
    }
    const maxNum = Number(maxPrice);
    if (maxPrice && Number.isFinite(maxNum) && maxNum > 0) {
      list = list.filter((p) =>
        currency === "BDT" ? p.basePriceBdt <= maxNum : p.basePriceUsd <= maxNum,
      );
    }
    if (sort === "price_asc") {
      list.sort((a, b) =>
        currency === "BDT" ? a.basePriceBdt - b.basePriceBdt : a.basePriceUsd - b.basePriceUsd,
      );
    } else if (sort === "price_desc") {
      list.sort((a, b) =>
        currency === "BDT" ? b.basePriceBdt - a.basePriceBdt : b.basePriceUsd - a.basePriceUsd,
      );
    }
    return list;
  }, [initialProducts, category, q, color, inStockOnly, maxPrice, sort, currency]);

  const hasActiveFilters = Boolean(q || category !== "ALL" || color || inStockOnly || maxPrice);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink">
            {t("title")}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>

        <div className="flex items-center gap-2">
          {compareSlugs.length > 0 && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-accent bg-accent/5 px-3 py-2 text-xs font-semibold text-accent"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              {t("compare")} ({compareSlugs.length}/3)
            </button>
          )}
          <select
            value={sort}
            onChange={(e) => updateParam("sort", e.target.value)}
            aria-label={t("sortBy")}
            className="rounded-lg border border-border bg-white px-3 py-2 text-xs font-medium text-ink outline-none focus:border-accent"
          >
            <option value="featured">{t("sortFeatured")}</option>
            <option value="price_asc">{t("sortPriceAsc")}</option>
            <option value="price_desc">{t("sortPriceDesc")}</option>
            <option value="newest">{t("sortNewest")}</option>
          </select>
        </div>
      </div>

      {/* Category Pills */}
      <div className="mt-5 flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => updateParam("category", cat)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              category === cat
                ? "bg-ink text-white"
                : "border border-border bg-white text-ink hover:bg-secondary"
            }`}
          >
            {tCat(cat)}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Sidebar Filters (URL-synced) */}
        <aside className="space-y-5 rounded-2xl border border-border bg-white p-5 lg:col-span-3 lg:self-start">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-ink">
              <SlidersHorizontal className="h-4 w-4" />
              {t("filters")}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
              >
                <RotateCcw className="h-3 w-3" />
                {t("reset")}
              </button>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink">
              {locale === "bn" ? "খুঁজুন (EN/BN/Banglish)" : "Search (EN/BN/Banglish)"}
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                value={q}
                onChange={(e) => updateParam("q", e.target.value)}
                placeholder={locale === "bn" ? "যেমন: quiet keyboard" : "e.g. quiet keyboard"}
                className="w-full rounded-lg border border-border bg-canvas py-2 pl-8 pr-3 text-xs text-ink outline-none focus:border-accent"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink">
              {t("priceRange")} ({currency === "BDT" ? "Max ৳" : "Max $"})
            </label>
            <input
              type="number"
              min={0}
              value={maxPrice}
              onChange={(e) => updateParam("max", e.target.value)}
              placeholder={currency === "BDT" ? "e.g. 20000" : "e.g. 200"}
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-ink outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink">{t("colorFinish")}</label>
            <div className="flex flex-wrap gap-1.5">
              {FINISH_OPTIONS.map((opt) => (
                <button
                  key={opt || "any"}
                  type="button"
                  onClick={() => updateParam("color", opt || null)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium capitalize transition ${
                    color === opt
                      ? "bg-ink text-white"
                      : "border border-border bg-canvas text-ink hover:bg-secondary"
                  }`}
                >
                  {opt || (locale === "bn" ? "সব" : "Any")}
                </button>
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-ink">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => updateParam("inStock", e.target.checked ? "true" : null)}
              className="h-4 w-4 rounded border-border accent-ink"
            />
            {t("inStockOnly")}
          </label>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          <p className="mb-4 text-xs text-muted-foreground">
            {filtered.length} / {initialProducts.length}{" "}
            {locale === "bn" ? "টি পণ্য দেখাচ্ছে" : "curated SKUs shown"}
          </p>

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-border bg-white p-12 text-center">
              <p className="font-display text-base font-bold text-ink">{t("emptyTitle")}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t("emptyBody")}</p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-white"
              >
                {t("reset")}
              </button>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((product) => (
                <ProductCard key={product.slug} product={product} locale={locale} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
