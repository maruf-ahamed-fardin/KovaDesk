import { FALLBACK_PRESETS, FALLBACK_PRODUCTS } from "./catalog-fallback";
import type { Currency, Locale, ProductCategory, ProductDto, SetupPresetDto } from "./types";

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

async function safeFetchJson<T>(path: string, init?: RequestInit): Promise<T | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      next: { revalidate: 60 },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export interface ProductFilterParams {
  q?: string;
  category?: ProductCategory | "ALL";
  min?: number;
  max?: number;
  color?: string;
  inStock?: boolean;
  sort?: "featured" | "price_asc" | "price_desc" | "newest";
  locale?: Locale;
  currency?: Currency;
}

export async function fetchProducts(params: ProductFilterParams = {}): Promise<ProductDto[]> {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.category && params.category !== "ALL") qs.set("category", params.category);
  if (params.min !== undefined) qs.set("min", String(params.min));
  if (params.max !== undefined) qs.set("max", String(params.max));
  if (params.color) qs.set("color", params.color);
  if (params.inStock) qs.set("inStock", "true");
  if (params.sort) qs.set("sort", params.sort);
  if (params.locale) qs.set("locale", params.locale);
  if (params.currency) qs.set("currency", params.currency);

  const live = await safeFetchJson<{ items: ProductDto[]; total: number }>(
    `/products${qs.toString() ? `?${qs.toString()}` : ""}`,
  );
  if (live && Array.isArray(live.items)) {
    return live.items;
  }

  // Deterministic client/SSR fallback mirroring backend filtering when API/DB is offline
  let list = [...FALLBACK_PRODUCTS];
  if (params.category && params.category !== "ALL") {
    list = list.filter((p) => p.category === params.category);
  }
  if (params.q && params.q.trim().length > 0) {
    const tokens = params.q.toLowerCase().trim().split(/\s+/);
    list = list.filter((p) => {
      const hay = `${p.titleEn} ${p.titleBn} ${p.descEn} ${p.descBn} ${p.slug} ${p.tags.join(" ")}`.toLowerCase();
      return tokens.some((t) => hay.includes(t));
    });
  }
  if (params.color && params.color.trim().length > 0) {
    const c = params.color.toLowerCase();
    list = list.filter((p) =>
      p.variants.some(
        (v) => v.colorName.toLowerCase().includes(c) || v.finish.toLowerCase().includes(c),
      ),
    );
  }
  if (params.inStock) {
    list = list.filter((p) => p.totalAvailableStock > 0);
  }
  const useBdt = params.currency === "BDT";
  if (params.min !== undefined) {
    list = list.filter((p) => (useBdt ? p.basePriceBdt : p.basePriceUsd) >= params.min!);
  }
  if (params.max !== undefined) {
    list = list.filter((p) => (useBdt ? p.basePriceBdt : p.basePriceUsd) <= params.max!);
  }
  if (params.sort === "price_asc") {
    list.sort((a, b) => (useBdt ? a.basePriceBdt - b.basePriceBdt : a.basePriceUsd - b.basePriceUsd));
  } else if (params.sort === "price_desc") {
    list.sort((a, b) => (useBdt ? b.basePriceBdt - a.basePriceBdt : b.basePriceUsd - a.basePriceUsd));
  }
  return list;
}

export async function fetchProductBySlug(
  slug: string,
  locale: Locale = "en",
): Promise<ProductDto | null> {
  const live = await safeFetchJson<ProductDto>(`/products/${encodeURIComponent(slug)}?locale=${locale}`);
  if (live) return live;
  return FALLBACK_PRODUCTS.find((p) => p.slug === slug) ?? null;
}

export async function fetchSetupPresets(): Promise<SetupPresetDto[]> {
  const live = await safeFetchJson<SetupPresetDto[]>("/setup-presets");
  if (live && Array.isArray(live)) return live;
  return FALLBACK_PRESETS;
}
