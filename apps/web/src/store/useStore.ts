"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { API_BASE_URL } from "@/lib/api";
import { FALLBACK_PRESETS, FALLBACK_PRODUCTS } from "@/lib/catalog-fallback";
import { evaluateSetupCompatibility } from "@/lib/compatibility";
import type {
  AuthUser,
  CompatibilityReport,
  Currency,
  ProductCategory,
  ProductDto,
  ProductVariantDto,
} from "@/lib/types";

export interface CartLineItem {
  variantId: string;
  productId: string;
  slug: string;
  sku: string;
  titleEn: string;
  titleBn: string;
  category: ProductCategory;
  colorName: string;
  finish: string;
  imageUrl: string;
  unitUsd: number;
  unitBdt: number;
  availableQty: number;
  quantity: number;
  specsJson: Record<string, string | number | boolean>;
}

export interface LocalOrderRecord {
  orderNumber: string;
  customerEmail: string;
  status: string;
  gateway: "STRIPE" | "SSLCOMMERZ";
  currency: Currency;
  subtotal: number;
  bundleDiscount: number;
  couponDiscount: number;
  shipping: number;
  total: number;
  giftNote: string | null;
  createdAt: string;
  items: Array<{
    sku: string;
    titleEn: string;
    titleBn: string;
    colorName: string;
    unitPrice: number;
    quantity: number;
  }>;
  timeline: Array<{ status: string; note: string; at: string }>;
}

const VALID_COUPONS: Record<
  string,
  { type: "PERCENT" | "FIXED_BDT"; value: number; minUsd?: number; minBdt?: number }
> = {
  WELCOME10: { type: "PERCENT", value: 10, minUsd: 50, minBdt: 5000 },
  DESK15: { type: "PERCENT", value: 15, minUsd: 250, minBdt: 25000 },
  BDT500: { type: "FIXED_BDT", value: 500, minBdt: 8000 },
};

interface KovaStoreState {
  currency: Currency;
  guestToken: string;
  user: AuthUser | null;
  accessToken: string | null;
  cartItems: CartLineItem[];
  couponCode: string | null;
  couponError: string | null;
  wishlistSlugs: string[];
  compareSlugs: string[];
  savedAlerts: Array<{ sku: string; email: string; type: "RESTOCK" | "PRICE_DROP"; createdAt: string }>;
  localOrders: LocalOrderRecord[];

  cartOpen: boolean;
  compareOpen: boolean;
  commandOpen: boolean;
  assistantOpen: boolean;
  visualSearchOpen: boolean;
  assistantInitialPrompt: string;

  setCurrency: (c: Currency) => void;
  setCartOpen: (v: boolean) => void;
  setCompareOpen: (v: boolean) => void;
  setCommandOpen: (v: boolean) => void;
  setVisualSearchOpen: (v: boolean) => void;
  openAssistant: (prompt?: string) => void;
  setAssistantOpen: (v: boolean) => void;

  addToCart: (product: ProductDto, variant?: ProductVariantDto, qty?: number) => void;
  addPresetBundle: (presetSlug: string) => void;
  updateQty: (variantId: string, qty: number) => void;
  removeItem: (variantId: string) => void;
  clearCart: () => void;
  applyCoupon: (code: string) => { ok: boolean; message: string };
  removeCoupon: () => void;

  toggleWishlist: (slug: string) => void;
  toggleCompare: (slug: string) => void;
  clearCompare: () => void;
  addStockAlert: (sku: string, email: string, type: "RESTOCK" | "PRICE_DROP") => void;
  recordOrder: (order: LocalOrderRecord) => void;

  demoLogin: (role: "CUSTOMER" | "ADMIN") => Promise<void>;
  signOut: () => void;
}

const makeGuestToken = () =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `guest-${Math.random().toString(36).slice(2, 12)}`;

export function computeCartTotals(items: CartLineItem[], couponCode: string | null) {
  const subtotalUsd = Number(items.reduce((s, i) => s + i.unitUsd * i.quantity, 0).toFixed(2));
  const subtotalBdt = Math.round(items.reduce((s, i) => s + i.unitBdt * i.quantity, 0));

  const compatibility: CompatibilityReport = evaluateSetupCompatibility(
    items.map((i) => ({
      variantId: i.variantId,
      sku: i.sku,
      slug: i.slug,
      titleEn: i.titleEn,
      titleBn: i.titleBn,
      category: i.category,
      colorName: i.colorName,
      finish: i.finish,
      specsJson: i.specsJson,
    })),
  );

  const bundleDiscountUsd = compatibility.bundleEligible
    ? Number(((subtotalUsd * compatibility.bundleDiscountPct) / 100).toFixed(2))
    : 0;
  const bundleDiscountBdt = compatibility.bundleEligible
    ? Math.round((subtotalBdt * compatibility.bundleDiscountPct) / 100)
    : 0;

  const afterBundleUsd = Math.max(0, subtotalUsd - bundleDiscountUsd);
  const afterBundleBdt = Math.max(0, subtotalBdt - bundleDiscountBdt);

  let couponDiscountUsd = 0;
  let couponDiscountBdt = 0;
  const rule = couponCode ? VALID_COUPONS[couponCode.toUpperCase()] : undefined;
  if (rule) {
    const meetsMin =
      (rule.minUsd === undefined || subtotalUsd >= rule.minUsd) &&
      (rule.minBdt === undefined || subtotalBdt >= rule.minBdt);
    if (meetsMin) {
      if (rule.type === "PERCENT") {
        couponDiscountUsd = Number(((afterBundleUsd * rule.value) / 100).toFixed(2));
        couponDiscountBdt = Math.round((afterBundleBdt * rule.value) / 100);
      } else {
        couponDiscountBdt = Math.min(afterBundleBdt, rule.value);
        couponDiscountUsd = Math.min(afterBundleUsd, Number((rule.value / 120).toFixed(2)));
      }
    }
  }

  const totalUsd = Number(Math.max(0, afterBundleUsd - couponDiscountUsd).toFixed(2));
  const totalBdt = Math.round(Math.max(0, afterBundleBdt - couponDiscountBdt));

  return {
    itemCount: items.reduce((s, i) => s + i.quantity, 0),
    subtotalUsd,
    subtotalBdt,
    bundleDiscountUsd,
    bundleDiscountBdt,
    couponDiscountUsd,
    couponDiscountBdt,
    totalUsd,
    totalBdt,
    freeShippingThresholdUsd: 150,
    freeShippingThresholdBdt: 15000,
    compatibility,
  };
}

export const useStore = create<KovaStoreState>()(
  persist(
    (set, get) => ({
      currency: "USD",
      guestToken: makeGuestToken(),
      user: null,
      accessToken: null,
      cartItems: [],
      couponCode: null,
      couponError: null,
      wishlistSlugs: ["monolith-75-silent-keyboard", "halo-asym-monitor-light-bar"],
      compareSlugs: [],
      savedAlerts: [],
      localOrders: [
        {
          orderNumber: "KVD-2026-1001",
          customerEmail: "customer@kovadesk.demo",
          status: "DELIVERED",
          gateway: "SSLCOMMERZ",
          currency: "BDT",
          subtotal: 31700,
          bundleDiscount: 0,
          couponDiscount: 3170,
          shipping: 0,
          total: 28530,
          giftNote: "Late-night studio upgrade.",
          createdAt: "2026-12-26T14:20:00.000Z",
          items: [
            {
              sku: "KVD-KB75-OBS",
              titleEn: "Monolith 75 Silent Mechanical Keyboard",
              titleBn: "মনোলিথ ৭৫ সাইলেন্ট মেকানিক্যাল কিবোর্ড",
              colorName: "Obsidian Black",
              unitPrice: 19900,
              quantity: 1,
            },
            {
              sku: "KVD-LBAR-OBS",
              titleEn: "Halo Asymmetric Monitor Light Bar",
              titleBn: "হ্যালো অ্যাসিমেট্রিক মনিটর লাইট বার",
              colorName: "Obsidian Matte",
              unitPrice: 11800,
              quantity: 1,
            },
          ],
          timeline: [
            { status: "PENDING", note: "Order created via checkout", at: "2026-12-26T14:20:00.000Z" },
            { status: "PAID", note: "Verified via SSLCommerz Validation API", at: "2026-12-26T14:23:00.000Z" },
            { status: "PACKED", note: "Quality checked and sealed", at: "2026-12-27T09:15:00.000Z" },
            { status: "SHIPPED", note: "Dispatched via Dhaka Express Courier", at: "2026-12-28T11:30:00.000Z" },
            { status: "DELIVERED", note: "Signed by recipient", at: "2026-12-29T16:45:00.000Z" },
          ],
        },
      ],

      cartOpen: false,
      compareOpen: false,
      commandOpen: false,
      assistantOpen: false,
      visualSearchOpen: false,
      assistantInitialPrompt: "",

      setCurrency: (currency) => set({ currency }),
      setCartOpen: (cartOpen) => set({ cartOpen }),
      setCompareOpen: (compareOpen) => set({ compareOpen }),
      setCommandOpen: (commandOpen) => set({ commandOpen }),
      setVisualSearchOpen: (visualSearchOpen) => set({ visualSearchOpen }),
      openAssistant: (prompt = "") => set({ assistantOpen: true, assistantInitialPrompt: prompt }),
      setAssistantOpen: (assistantOpen) => set({ assistantOpen }),

      addToCart: (product, selectedVariant, qty = 1) => {
        const variant =
          selectedVariant ??
          product.variants.find((v) => v.availableQty > 0) ??
          product.variants[0];
        if (!variant || variant.availableQty <= 0) return;

        set((state) => {
          const existing = state.cartItems.find((i) => i.variantId === variant.id);
          const nextItems = existing
            ? state.cartItems.map((i) =>
                i.variantId === variant.id
                  ? { ...i, quantity: Math.min(i.availableQty, i.quantity + qty) }
                  : i,
              )
            : [
                ...state.cartItems,
                {
                  variantId: variant.id,
                  productId: product.id,
                  slug: product.slug,
                  sku: variant.sku,
                  titleEn: product.titleEn,
                  titleBn: product.titleBn,
                  category: product.category,
                  colorName: variant.colorName,
                  finish: variant.finish,
                  imageUrl: variant.imageUrl,
                  unitUsd: Number((product.basePriceUsd + variant.priceDeltaUsd).toFixed(2)),
                  unitBdt: Math.round(product.basePriceBdt + variant.priceDeltaBdt),
                  availableQty: variant.availableQty,
                  quantity: Math.min(variant.availableQty, qty),
                  specsJson: product.specsJson,
                },
              ];
          return { cartItems: nextItems, cartOpen: true };
        });

        // Fire-and-forget optimistic sync to NestJS API if online
        const { accessToken, guestToken } = get();
        void fetch(`${API_BASE_URL}/cart/items`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-guest-token": guestToken,
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify({ variantId: variant.id, quantity: qty }),
        }).catch(() => {});
      },

      addPresetBundle: (presetSlug) => {
        const preset = FALLBACK_PRESETS.find((p) => p.slug === presetSlug);
        if (!preset) return;

        for (const item of preset.items) {
          const product = FALLBACK_PRODUCTS.find((p) => p.slug === item.productSlug);
          const variant = product?.variants.find((v) => v.sku === item.sku);
          if (product && variant) {
            get().addToCart(product, variant, 1);
          }
        }
        set({ cartOpen: true });
      },

      updateQty: (variantId, qty) =>
        set((state) => ({
          cartItems:
            qty <= 0
              ? state.cartItems.filter((i) => i.variantId !== variantId)
              : state.cartItems.map((i) =>
                  i.variantId === variantId
                    ? { ...i, quantity: Math.min(i.availableQty, qty) }
                    : i,
                ),
        })),

      removeItem: (variantId) =>
        set((state) => ({
          cartItems: state.cartItems.filter((i) => i.variantId !== variantId),
        })),

      clearCart: () => set({ cartItems: [], couponCode: null, couponError: null }),

      applyCoupon: (rawCode) => {
        const code = rawCode.trim().toUpperCase();
        const rule = VALID_COUPONS[code];
        if (!rule) {
          const msg = `Invalid promo code '${code}'. Try WELCOME10, DESK15, or BDT500.`;
          set({ couponError: msg });
          return { ok: false, message: msg };
        }
        const totals = computeCartTotals(get().cartItems, null);
        if (rule.minUsd !== undefined && totals.subtotalUsd < rule.minUsd) {
          const msg = `${code} requires a minimum spend of $${rule.minUsd}.`;
          set({ couponError: msg });
          return { ok: false, message: msg };
        }
        if (rule.minUsd === undefined && rule.minBdt !== undefined && totals.subtotalBdt < rule.minBdt) {
          const msg = `${code} requires a minimum spend of ৳${rule.minBdt.toLocaleString("en-US")}.`;
          set({ couponError: msg });
          return { ok: false, message: msg };
        }
        set({ couponCode: code, couponError: null });
        return { ok: true, message: `Coupon ${code} applied.` };
      },

      removeCoupon: () => set({ couponCode: null, couponError: null }),

      toggleWishlist: (slug) =>
        set((state) => ({
          wishlistSlugs: state.wishlistSlugs.includes(slug)
            ? state.wishlistSlugs.filter((s) => s !== slug)
            : [...state.wishlistSlugs, slug],
        })),

      toggleCompare: (slug) =>
        set((state) => {
          if (state.compareSlugs.includes(slug)) {
            return { compareSlugs: state.compareSlugs.filter((s) => s !== slug) };
          }
          if (state.compareSlugs.length >= 3) {
            return { compareSlugs: [...state.compareSlugs.slice(1), slug] };
          }
          return { compareSlugs: [...state.compareSlugs, slug] };
        }),

      clearCompare: () => set({ compareSlugs: [] }),

      addStockAlert: (sku, email, type) =>
        set((state) => ({
          savedAlerts: [
            { sku, email, type, createdAt: new Date().toISOString() },
            ...state.savedAlerts.filter((a) => !(a.sku === sku && a.type === type)),
          ],
        })),

      recordOrder: (order) =>
        set((state) => ({
          localOrders: [order, ...state.localOrders],
        })),

      demoLogin: async (role) => {
        const guestToken = get().guestToken;
        try {
          const res = await fetch(`${API_BASE_URL}/auth/demo-login`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-guest-token": guestToken,
            },
            body: JSON.stringify({ role }),
          });
          if (res.ok) {
            const data = (await res.json()) as { accessToken: string; user: AuthUser };
            set({ user: data.user, accessToken: data.accessToken });
            return;
          }
        } catch {
          // Graceful local demo fallback when backend/DB is not running yet
        }

        const fallbackUser: AuthUser =
          role === "ADMIN"
            ? {
                id: "demo-admin",
                email: "admin@kovadesk.demo",
                name: "KovaDesk Demo Admin",
                role: "ADMIN",
                locale: "en",
                isDemo: true,
              }
            : {
                id: "demo-customer",
                email: "customer@kovadesk.demo",
                name: "Arif Rahman",
                role: "CUSTOMER",
                locale: "en",
                isDemo: true,
              };
        set({ user: fallbackUser, accessToken: "demo-local-session" });
      },

      signOut: () => set({ user: null, accessToken: null }),
    }),
    {
      name: "kovadesk-store-v2",
      partialize: (state) => ({
        currency: state.currency,
        guestToken: state.guestToken,
        user: state.user,
        accessToken: state.accessToken,
        cartItems: state.cartItems,
        couponCode: state.couponCode,
        wishlistSlugs: state.wishlistSlugs,
        compareSlugs: state.compareSlugs,
        savedAlerts: state.savedAlerts,
        localOrders: state.localOrders,
      }),
    },
  ),
);
