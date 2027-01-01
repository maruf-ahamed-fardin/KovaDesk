"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Bell,
  CheckCircle2,
  FileText,
  Heart,
  MapPin,
  Package,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Suspense, useState } from "react";
import { API_BASE_URL } from "@/lib/api";
import { FALLBACK_PRODUCTS } from "@/lib/catalog-fallback";
import { formatMoney, formatSingleCurrency } from "@/lib/format";
import type { Locale } from "@/lib/types";
import { useStore } from "@/store/useStore";

type AccountTab = "orders" | "wishlist" | "addresses" | "alerts" | "ai";

function AccountInner() {
  const params = useParams<{ locale: string }>();
  const locale = (params?.locale === "bn" ? "bn" : "en") as Locale;
  const isBn = locale === "bn";
  const t = useTranslations("account");
  const sp = useSearchParams();
  const initialTab = (sp.get("tab") as AccountTab) || "orders";

  const [tab, setTab] = useState<AccountTab>(initialTab);
  const {
    user,
    demoLogin,
    localOrders,
    wishlistSlugs,
    toggleWishlist,
    savedAlerts,
    currency,
    addToCart,
  } = useStore();

  const [addresses, setAddresses] = useState([
    {
      id: "addr-1",
      label: "Home Studio",
      recipientName: "Arif Rahman",
      phone: "+8801700000000",
      line1: "House 14, Road 7, Banani",
      city: "Dhaka 1213, BD",
      isDefault: true,
    },
  ]);
  const [newLabel, setNewLabel] = useState("");
  const [newLine1, setNewLine1] = useState("");

  const wishlistProducts = wishlistSlugs
    .map((slug) => FALLBACK_PRODUCTS.find((p) => p.slug === slug))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const addAddress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim() || !newLine1.trim()) return;
    setAddresses((prev) => [
      ...prev,
      {
        id: `addr-${Date.now()}`,
        label: newLabel.trim(),
        recipientName: user?.name ?? "Studio Member",
        phone: "+8801700000000",
        line1: newLine1.trim(),
        city: "Dhaka, BD",
        isDefault: false,
      },
    ]);
    setNewLabel("");
    setNewLine1("");
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink">
            {t("title")}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {user ? `${user.name} · ${user.email}` : isBn ? "ডেমো অ্যাকাউন্ট দিয়ে দ্রুত প্রিভিউ করুন" : "Sign in instantly with 1-click demo access"}
          </p>
        </div>

        {!user && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void demoLogin("CUSTOMER")}
              className="rounded-xl bg-ink px-4 py-2 text-xs font-semibold text-white hover:bg-ink/90"
            >
              1-Click Demo Customer
            </button>
            <button
              type="button"
              onClick={() => void demoLogin("ADMIN")}
              className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-ink hover:bg-secondary"
            >
              Demo Admin (Sandbox)
            </button>
          </div>
        )}

        {user?.isDemo && user.role === "ADMIN" && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-accent/30 bg-accent/5 px-3.5 py-2 text-xs font-semibold text-accent">
            <ShieldCheck className="h-4 w-4" />
            Demo Admin Sandbox Guard Active (Read-Only Writes)
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {(
          [
            ["orders", t("ordersTab"), Package],
            ["wishlist", `${t("wishlistTab")} (${wishlistProducts.length})`, Heart],
            ["addresses", t("addressesTab"), MapPin],
            ["alerts", `${t("alertsTab")} (${savedAlerts.length})`, Bell],
            ["ai", t("aiHistoryTab"), Sparkles],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              tab === key
                ? "bg-ink text-white"
                : "border border-border bg-white text-ink hover:bg-secondary"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {tab === "orders" && (
          <div className="space-y-5">
            {localOrders.map((order) => (
              <article key={order.orderNumber} className="rounded-2xl border border-border bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <p className="font-mono text-sm font-bold text-ink">{order.orderNumber}</p>
                    <p className="text-xs text-muted-foreground">
                      {order.gateway} · {order.createdAt.slice(0, 10)} ·{" "}
                      <span className="font-semibold text-success">{order.status}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-display text-lg font-extrabold text-ink">
                      {formatSingleCurrency(order.total, order.currency)}
                    </span>
                    <a
                      href={`${API_BASE_URL}/orders/${encodeURIComponent(order.orderNumber)}/invoice?email=${encodeURIComponent(order.customerEmail)}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-ink hover:bg-secondary"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      {t("downloadInvoice")}
                    </a>
                  </div>
                </div>

                {/* Frozen Item Snapshots */}
                <ul className="mt-3 space-y-1.5 text-xs">
                  {order.items.map((item) => (
                    <li key={item.sku} className="flex justify-between text-ink">
                      <span>
                        {item.quantity}× {isBn ? item.titleBn : item.titleEn} ({item.colorName})
                      </span>
                      <span className="font-mono">
                        {formatSingleCurrency(item.unitPrice * item.quantity, order.currency)}
                      </span>
                    </li>
                  ))}
                </ul>

                {order.giftNote && (
                  <p className="mt-3 rounded-lg bg-canvas px-3 py-2 text-xs text-muted-foreground">
                    Note: &ldquo;{order.giftNote}&rdquo;
                  </p>
                )}

                {/* Chronological OrderStatusHistory Timeline */}
                <ol className="mt-5 grid gap-3 border-t border-border pt-4 sm:grid-cols-5">
                  {order.timeline.map((ev, idx) => (
                    <li key={`${ev.status}-${idx}`} className="rounded-xl border border-border bg-canvas p-3">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-ink">
                        <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                        {ev.status}
                      </div>
                      <p className="mt-1 text-[10px] text-muted-foreground">{ev.note}</p>
                      <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                        {ev.at.slice(0, 10)}
                      </p>
                    </li>
                  ))}
                </ol>
              </article>
            ))}
          </div>
        )}

        {tab === "wishlist" && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {wishlistProducts.map((p) => (
              <div key={p.slug} className="flex flex-col justify-between rounded-2xl border border-border bg-white p-5">
                <div>
                  <Link
                    href={`/${locale}/products/${p.slug}`}
                    className="font-display text-base font-bold text-ink hover:text-accent"
                  >
                    {isBn ? p.titleBn : p.titleEn}
                  </Link>
                  <p className="mt-1 font-display text-sm font-extrabold text-ink">
                    {formatMoney(p.basePriceUsd, p.basePriceBdt, currency)}
                  </p>
                </div>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => addToCart(p)}
                    className="flex-1 rounded-lg bg-ink py-2 text-xs font-semibold text-white"
                  >
                    Add to Cart
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(p.slug)}
                    className="rounded-lg border border-border px-3 py-2 text-xs text-muted-foreground hover:text-red-600"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "addresses" && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-3">
              {addresses.map((addr) => (
                <div key={addr.id} className="rounded-2xl border border-border bg-white p-5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-ink">{addr.label}</span>
                    {addr.isDefault && (
                      <span className="rounded bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-success">
                        Default
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-muted-foreground">{addr.recipientName}</p>
                  <p className="text-muted-foreground">{addr.line1}</p>
                  <p className="text-muted-foreground">{addr.city}</p>
                </div>
              ))}
            </div>
            <form onSubmit={addAddress} className="space-y-3 rounded-2xl border border-border bg-white p-5">
              <h2 className="font-display text-sm font-bold text-ink">
                {isBn ? "নতুন ঠিকানা যোগ করুন" : "Add Shipping Address"}
              </h2>
              <input
                type="text"
                required
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Label (e.g. Studio Office)"
                className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={newLine1}
                onChange={(e) => setNewLine1(e.target.value)}
                placeholder="Street address"
                className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-white"
              >
                Save Address
              </button>
            </form>
          </div>
        )}

        {tab === "alerts" && (
          <div className="rounded-2xl border border-border bg-white p-6 text-xs">
            {savedAlerts.length === 0 ? (
              <p className="text-muted-foreground">
                {isBn
                  ? "এখনো কোনো রিস্টক বা প্রাইস-ড্রপ অ্যালার্ট সেট করা হয়নি।"
                  : "No active restock or price-drop alerts yet. Subscribe on any product page."}
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {savedAlerts.map((a, idx) => (
                  <li key={idx} className="flex items-center justify-between py-3">
                    <div>
                      <p className="font-mono font-bold text-ink">{a.sku}</p>
                      <p className="text-muted-foreground">{a.email}</p>
                    </div>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-semibold text-accent">
                      {a.type}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {tab === "ai" && (
          <div className="rounded-2xl border border-border bg-white p-6 text-xs text-muted-foreground">
            {isBn
              ? "আপনার সংরক্ষিত AI সেটআপ অ্যাডভাইজার সেশনগুলো এখানে দেখা যাবে (Track B Step 8-এ লাইভ Gemini SSE যুক্ত হবে)।"
              : "Persisted AI Shopping Assistant sessions appear here once live Gemini SSE persistence is enabled in Track B."}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-sm">Loading account…</div>}>
      <AccountInner />
    </Suspense>
  );
}
