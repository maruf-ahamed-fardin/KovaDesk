"use client";

import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { formatMoney, formatSingleCurrency } from "@/lib/format";
import type { Locale } from "@/lib/types";
import { computeCartTotals, useStore } from "@/store/useStore";

export function CartDrawer({ locale }: { locale: Locale }) {
  const t = useTranslations("cart");
  const isBn = locale === "bn";
  const [promoInput, setPromoInput] = useState("");
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);

  const {
    cartOpen,
    setCartOpen,
    cartItems,
    couponCode,
    currency,
    updateQty,
    removeItem,
    applyCoupon,
    removeCoupon,
  } = useStore();

  if (!cartOpen) return null;

  const totals = computeCartTotals(cartItems, couponCode);
  const threshold =
    currency === "BDT" ? totals.freeShippingThresholdBdt : totals.freeShippingThresholdUsd;
  const currentSub = currency === "BDT" ? totals.subtotalBdt : totals.subtotalUsd;
  const remaining = Math.max(0, threshold - currentSub);
  const progressPct = Math.min(100, Math.round((currentSub / threshold) * 100));

  const handleCouponSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoInput.trim()) return;
    const res = applyCoupon(promoInput);
    setPromoFeedback(res.message);
    if (res.ok) setPromoInput("");
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/40 backdrop-blur-xs">
      <div
        className="fixed inset-0"
        onClick={() => setCartOpen(false)}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-border bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-ink" />
            <h2 className="font-display text-base font-bold text-ink">
              {t("title")} ({totals.itemCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-secondary hover:text-ink"
            aria-label="Close cart"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Free Shipping Bar */}
        {cartItems.length > 0 && (
          <div className="border-b border-border bg-canvas px-5 py-3">
            <p className="text-xs font-medium text-ink">
              {remaining === 0
                ? t("freeShippingUnlocked")
                : t("freeShippingProgress", {
                    amount: formatSingleCurrency(remaining, currency),
                  })}
            </p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-border">
              <div
                className="h-full rounded-full bg-success transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {cartItems.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="h-10 w-10 text-muted-foreground/40" />
              <p className="mt-3 font-display text-base font-bold text-ink">{t("emptyTitle")}</p>
              <p className="mt-1 max-w-xs text-xs text-muted-foreground">{t("emptyBody")}</p>
              <Link
                href={`/${locale}/products`}
                onClick={() => setCartOpen(false)}
                className="mt-5 rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-white"
              >
                {isBn ? "ক্যাটালগ দেখুন" : "Browse Catalog"}
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Live Compatibility & Bundle Banner */}
              <div
                className={`rounded-xl border p-3.5 text-xs ${
                  totals.compatibility.overallStatus === "fail"
                    ? "border-red-200 bg-red-50/70 text-red-900"
                    : totals.compatibility.bundleEligible
                      ? "border-success/30 bg-teal-50/60 text-ink"
                      : "border-accent/25 bg-indigo-50/50 text-ink"
                }`}
              >
                <div className="flex items-center justify-between font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    {totals.compatibility.overallStatus === "fail" ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
                    ) : totals.compatibility.bundleEligible ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-accent" />
                    )}
                    {isBn ? "কমপ্যাটিবিলিটি স্কোর" : "Compatibility Score"}:{" "}
                    {totals.compatibility.score}/100
                  </span>
                  <Link
                    href={`/${locale}/builder`}
                    onClick={() => setCartOpen(false)}
                    className="text-[11px] underline"
                  >
                    {isBn ? "বিল্ডার" : "Visualizer"}
                  </Link>
                </div>
                {totals.compatibility.checks.slice(0, 2).map((chk) => (
                  <p key={chk.code} className="mt-1.5 text-[11px] leading-relaxed opacity-90">
                    • {isBn ? chk.detailBn : chk.detailEn}
                  </p>
                ))}
                {!totals.compatibility.bundleEligible &&
                  totals.compatibility.suggestedUpgrades[0] && (
                    <p className="mt-1.5 text-[11px] font-medium text-accent">
                      {isBn
                        ? totals.compatibility.suggestedUpgrades[0].reasonBn
                        : totals.compatibility.suggestedUpgrades[0].reasonEn}
                    </p>
                  )}
              </div>

              {/* Cart Items */}
              <ul className="divide-y divide-border">
                {cartItems.map((item) => (
                  <li key={item.variantId} className="flex gap-3 py-3.5">
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-border bg-canvas">
                      <Image
                        src={item.imageUrl}
                        alt={item.titleEn}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    </div>
                    <div className="flex flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/${locale}/products/${item.slug}`}
                          onClick={() => setCartOpen(false)}
                          className="text-xs font-bold text-ink hover:text-accent"
                        >
                          {isBn ? item.titleBn : item.titleEn}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeItem(item.variantId)}
                          className="text-muted-foreground hover:text-red-600"
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {item.colorName} · {item.sku}
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-md border border-border">
                          <button
                            type="button"
                            onClick={() => updateQty(item.variantId, item.quantity - 1)}
                            className="px-2 py-1 text-ink hover:bg-secondary"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="px-2.5 text-xs font-semibold text-ink">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.variantId, item.quantity + 1)}
                            className="px-2 py-1 text-ink hover:bg-secondary"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <span className="text-xs font-bold text-ink">
                          {formatMoney(
                            item.unitUsd * item.quantity,
                            item.unitBdt * item.quantity,
                            currency,
                          )}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Footer Totals & Checkout */}
        {cartItems.length > 0 && (
          <div className="border-t border-border bg-canvas p-5">
            <form onSubmit={handleCouponSubmit} className="mb-3 flex gap-2">
              <div className="relative flex-1">
                <Tag className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder={t("couponPlaceholder")}
                  className="w-full rounded-lg border border-border bg-white py-2 pl-8 pr-3 text-xs text-ink outline-none focus:border-accent"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg border border-border bg-white px-3 text-xs font-semibold text-ink hover:bg-secondary"
              >
                {t("apply")}
              </button>
            </form>

            {promoFeedback && (
              <p className="mb-2 text-[11px] text-muted-foreground">{promoFeedback}</p>
            )}

            <dl className="space-y-1.5 text-xs">
              <div className="flex justify-between text-muted-foreground">
                <dt>{t("subtotal")}</dt>
                <dd>{formatMoney(totals.subtotalUsd, totals.subtotalBdt, currency)}</dd>
              </div>

              {totals.bundleDiscountUsd > 0 && (
                <div className="flex justify-between font-medium text-success">
                  <dt>{t("bundleDiscount")}</dt>
                  <dd>-{formatMoney(totals.bundleDiscountUsd, totals.bundleDiscountBdt, currency)}</dd>
                </div>
              )}

              {couponCode && totals.couponDiscountUsd > 0 && (
                <div className="flex items-center justify-between font-medium text-accent">
                  <dt className="flex items-center gap-1.5">
                    <span>{t("couponDiscount", { code: couponCode })}</span>
                    <button
                      type="button"
                      onClick={removeCoupon}
                      className="text-[10px] underline"
                    >
                      {t("remove")}
                    </button>
                  </dt>
                  <dd>-{formatMoney(totals.couponDiscountUsd, totals.couponDiscountBdt, currency)}</dd>
                </div>
              )}

              <div className="flex justify-between border-t border-border pt-2 font-display text-sm font-extrabold text-ink">
                <dt>{t("total")}</dt>
                <dd>{formatMoney(totals.totalUsd, totals.totalBdt, currency)}</dd>
              </div>
            </dl>

            <Link
              href={`/${locale}/checkout`}
              onClick={() => setCartOpen(false)}
              className="mt-4 block w-full rounded-lg bg-ink py-3 text-center text-xs font-semibold text-white transition hover:bg-ink/90"
            >
              {t("checkoutCta")}
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}
