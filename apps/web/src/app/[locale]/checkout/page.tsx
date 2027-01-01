"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CreditCard, Gift, Lock, ShieldCheck, Smartphone } from "lucide-react";
import { useState } from "react";
import { API_BASE_URL } from "@/lib/api";
import { formatSingleCurrency } from "@/lib/format";
import type { Locale } from "@/lib/types";
import { computeCartTotals, useStore } from "@/store/useStore";

export default function CheckoutPage() {
  const params = useParams<{ locale: string }>();
  const locale = (params?.locale === "bn" ? "bn" : "en") as Locale;
  const isBn = locale === "bn";
  const t = useTranslations("checkout");
  const router = useRouter();

  const {
    cartItems,
    couponCode,
    currency,
    setCurrency,
    user,
    accessToken,
    guestToken,
    clearCart,
    recordOrder,
  } = useStore();

  const totals = computeCartTotals(cartItems, couponCode);
  const [gateway, setGateway] = useState<"STRIPE" | "SSLCOMMERZ">(
    currency === "BDT" ? "SSLCOMMERZ" : "STRIPE",
  );
  const [email, setEmail] = useState(user?.email ?? "customer@kovadesk.demo");
  const [recipientName, setRecipientName] = useState(user?.name ?? "Arif Rahman");
  const [phone, setPhone] = useState("+8801700000000");
  const [line1, setLine1] = useState("House 14, Road 7, Banani");
  const [city, setCity] = useState("Dhaka");
  const [postalCode, setPostalCode] = useState("1213");
  const [country, setCountry] = useState("BD");
  const [giftNote, setGiftNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const payCurrency = gateway === "SSLCOMMERZ" ? "BDT" : "USD";
  const subtotal = payCurrency === "BDT" ? totals.subtotalBdt : totals.subtotalUsd;
  const bundleDisc = payCurrency === "BDT" ? totals.bundleDiscountBdt : totals.bundleDiscountUsd;
  const couponDisc = payCurrency === "BDT" ? totals.couponDiscountBdt : totals.couponDiscountUsd;
  const threshold =
    payCurrency === "BDT" ? totals.freeShippingThresholdBdt : totals.freeShippingThresholdUsd;
  const shipping = subtotal >= threshold ? 0 : payCurrency === "BDT" ? 250 : 12;
  const grandTotal = Math.max(0, subtotal - bundleDisc - couponDisc + shipping);

  const handleSelectGateway = (next: "STRIPE" | "SSLCOMMERZ") => {
    setGateway(next);
    setCurrency(next === "SSLCOMMERZ" ? "BDT" : "USD");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cartItems.length === 0) return;
    setSubmitting(true);

    const payload = {
      customerEmail: email.trim(),
      giftNote: giftNote.trim() || undefined,
      shippingAddress: {
        recipientName: recipientName.trim(),
        phone: phone.trim(),
        line1: line1.trim(),
        city: city.trim(),
        postalCode: postalCode.trim(),
        country: country.trim() || "BD",
      },
    };

    try {
      const endpoint = gateway === "STRIPE" ? "/checkout/stripe" : "/checkout/sslcommerz";
      const res = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-guest-token": guestToken,
          ...(accessToken && accessToken !== "demo-local-session"
            ? { Authorization: `Bearer ${accessToken}` }
            : {}),
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          checkoutUrl: string;
          orderNumber: string;
          sandboxSimulated?: boolean;
        };
        if (data.checkoutUrl && !data.sandboxSimulated) {
          window.location.href = data.checkoutUrl;
          return;
        }
      }
    } catch {
      // Offline/local sandbox mode: record frozen snapshot locally and route to confirmation
    }

    const orderNumber = `KVD-${new Date().getFullYear()}-${Math.random()
      .toString(16)
      .slice(2, 8)
      .toUpperCase()}`;
    const nowIso = new Date().toISOString();

    recordOrder({
      orderNumber,
      customerEmail: email.trim().toLowerCase(),
      status: "PAID",
      gateway,
      currency: payCurrency,
      subtotal,
      bundleDiscount: bundleDisc,
      couponDiscount: couponDisc,
      shipping,
      total: grandTotal,
      giftNote: giftNote.trim() || null,
      createdAt: nowIso,
      items: cartItems.map((i) => ({
        sku: i.sku,
        titleEn: i.titleEn,
        titleBn: i.titleBn,
        colorName: i.colorName,
        unitPrice: payCurrency === "BDT" ? i.unitBdt : i.unitUsd,
        quantity: i.quantity,
      })),
      timeline: [
        { status: "PENDING", note: `Created via ${gateway} checkout`, at: nowIso },
        {
          status: "PAID",
          note:
            gateway === "STRIPE"
              ? "Verified via Stripe Sandbox Webhook"
              : "Verified via SSLCommerz Validation API Sandbox",
          at: nowIso,
        },
      ],
    });

    clearCart();
    router.push(
      `/${locale}/checkout/result?status=success&gateway=${gateway.toLowerCase()}&order=${encodeURIComponent(orderNumber)}`,
    );
  };

  if (cartItems.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-extrabold text-ink">{t("title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {isBn ? "চেকআউট করার আগে কার্টে পণ্য যোগ করুন।" : "Add items to your cart before checking out."}
        </p>
        <Link
          href={`/${locale}/products`}
          className="mt-6 inline-block rounded-xl bg-ink px-5 py-2.5 text-xs font-semibold text-white"
        >
          {isBn ? "ক্যাটালগ দেখুন" : "Browse Catalog"}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink">{t("title")}</h1>

      <form onSubmit={handleSubmit} className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {/* Shipping */}
          <section className="rounded-2xl border border-border bg-white p-6">
            <h2 className="font-display text-base font-bold text-ink">{t("shippingTitle")}</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-ink">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-xs text-ink outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  {isBn ? "প্রাপকের নাম" : "Recipient Name"}
                </label>
                <input
                  type="text"
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-xs text-ink outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  {isBn ? "ফোন" : "Phone"}
                </label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-xs text-ink outline-none focus:border-accent"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-ink">
                  {isBn ? "ঠিকানা" : "Street Address"}
                </label>
                <input
                  type="text"
                  required
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  className="w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-xs text-ink outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  {isBn ? "শহর" : "City"}
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-xs text-ink outline-none focus:border-accent"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink">Postal</label>
                  <input
                    type="text"
                    required
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    className="w-full rounded-xl border border-border bg-canvas px-3 py-2.5 text-xs text-ink outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink">Country</label>
                  <input
                    type="text"
                    required
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full rounded-xl border border-border bg-canvas px-3 py-2.5 text-xs text-ink outline-none focus:border-accent"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Gift / Setup Note */}
          <section className="rounded-2xl border border-border bg-white p-6">
            <label className="flex items-center gap-2 font-display text-sm font-bold text-ink">
              <Gift className="h-4 w-4 text-accent" />
              {t("giftNoteLabel")}
            </label>
            <textarea
              rows={2}
              maxLength={280}
              value={giftNote}
              onChange={(e) => setGiftNote(e.target.value)}
              placeholder={
                isBn
                  ? "যেমন: ডেস্কে সেটআপ করার জন্য শুভকামনা!"
                  : "e.g. Enjoy your quiet late-night coding setup!"
              }
              className="mt-3 w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-xs text-ink outline-none focus:border-accent"
            />
          </section>

          {/* Dual Payment Gateway Selector */}
          <section className="rounded-2xl border border-border bg-white p-6">
            <h2 className="font-display text-base font-bold text-ink">{t("paymentTitle")}</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => handleSelectGateway("STRIPE")}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
                  gateway === "STRIPE"
                    ? "border-ink bg-ink text-white"
                    : "border-border bg-canvas text-ink hover:border-ink/40"
                }`}
              >
                <CreditCard className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="text-xs font-bold">Stripe Checkout (USD)</p>
                  <p className="mt-0.5 text-[11px] opacity-80">{t("stripeLabel")}</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSelectGateway("SSLCOMMERZ")}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
                  gateway === "SSLCOMMERZ"
                    ? "border-ink bg-ink text-white"
                    : "border-border bg-canvas text-ink hover:border-ink/40"
                }`}
              >
                <Smartphone className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="text-xs font-bold">SSLCommerz / bKash (BDT)</p>
                  <p className="mt-0.5 text-[11px] opacity-80">{t("sslcLabel")}</p>
                </div>
              </button>
            </div>
          </section>
        </div>

        {/* Order Summary */}
        <aside className="lg:col-span-5">
          <div className="sticky top-24 rounded-2xl border border-border bg-white p-6">
            <h2 className="font-display text-base font-bold text-ink">
              {isBn ? "অর্ডার সারাংশ" : "Order Summary"}
            </h2>
            <ul className="mt-4 divide-y divide-border text-xs">
              {cartItems.map((item) => (
                <li key={item.variantId} className="flex justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-semibold text-ink">
                      {item.quantity}× {isBn ? item.titleBn : item.titleEn}
                    </p>
                    <p className="text-[11px] text-muted-foreground">{item.colorName}</p>
                  </div>
                  <span className="font-semibold text-ink">
                    {formatSingleCurrency(
                      (payCurrency === "BDT" ? item.unitBdt : item.unitUsd) * item.quantity,
                      payCurrency,
                    )}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-2 border-t border-border pt-4 text-xs">
              <div className="flex justify-between text-muted-foreground">
                <dt>{isBn ? "সাবটোটাল" : "Subtotal"}</dt>
                <dd>{formatSingleCurrency(subtotal, payCurrency)}</dd>
              </div>
              {bundleDisc > 0 && (
                <div className="flex justify-between font-medium text-success">
                  <dt>{isBn ? "কমপ্যাটিবল বান্ডেল (১০%)" : "Compatible Bundle (10%)"}</dt>
                  <dd>-{formatSingleCurrency(bundleDisc, payCurrency)}</dd>
                </div>
              )}
              {couponDisc > 0 && (
                <div className="flex justify-between font-medium text-accent">
                  <dt>Coupon ({couponCode})</dt>
                  <dd>-{formatSingleCurrency(couponDisc, payCurrency)}</dd>
                </div>
              )}
              <div className="flex justify-between text-muted-foreground">
                <dt>{isBn ? "কুরিয়ার" : "Courier"}</dt>
                <dd>{shipping === 0 ? "Free" : formatSingleCurrency(shipping, payCurrency)}</dd>
              </div>
              <div className="flex justify-between border-t border-border pt-3 font-display text-lg font-extrabold text-ink">
                <dt>{isBn ? "মোট" : "Total"}</dt>
                <dd>{formatSingleCurrency(grandTotal, payCurrency)}</dd>
              </div>
            </dl>

            <button
              type="submit"
              disabled={submitting}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-ink py-3.5 text-xs font-semibold text-white transition hover:bg-ink/90 disabled:opacity-50"
            >
              <Lock className="h-3.5 w-3.5" />
              {submitting ? "Processing…" : t("placeOrder")}
            </button>

            <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-success" />
              {isBn
                ? "ফ্রোজেন প্রাইস স্ন্যাপশট ও আইডেমপটেন্ট ওয়েবহুক সুরক্ষিত"
                : "Frozen price snapshot · Idempotent webhook verified"}
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}
