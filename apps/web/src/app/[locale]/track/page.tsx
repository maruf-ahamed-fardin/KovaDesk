"use client";

import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { CheckCircle2, FileText, PackageSearch } from "lucide-react";
import { useState } from "react";
import { API_BASE_URL } from "@/lib/api";
import { formatSingleCurrency } from "@/lib/format";
import type { Locale } from "@/lib/types";
import { type LocalOrderRecord, useStore } from "@/store/useStore";

export default function TrackOrderPage() {
  const params = useParams<{ locale: string }>();
  const locale = (params?.locale === "bn" ? "bn" : "en") as Locale;
  const isBn = locale === "bn";
  const t = useTranslations("track");

  const { localOrders } = useStore();
  const [orderNumber, setOrderNumber] = useState("KVD-2026-1001");
  const [email, setEmail] = useState("customer@kovadesk.demo");
  const [result, setResult] = useState<LocalOrderRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch(
        `${API_BASE_URL}/orders/lookup?orderNumber=${encodeURIComponent(orderNumber.trim())}&email=${encodeURIComponent(email.trim())}`,
      );
      if (res.ok) {
        const data = await res.json();
        setResult({
          orderNumber: data.orderNumber,
          customerEmail: data.customerEmail,
          status: data.status,
          gateway: data.gateway,
          currency: data.currency,
          subtotal: Number(data.subtotalAmount),
          bundleDiscount: Number(data.bundleDiscountAmt),
          couponDiscount: Number(data.discountAmount),
          shipping: Number(data.shippingAmount),
          total: Number(data.totalAmount),
          giftNote: data.giftNote,
          createdAt: data.createdAt,
          items: (data.items || []).map((i: Record<string, unknown>) => ({
            sku: String(i.skuSnapshot),
            titleEn: String(i.titleSnapshotEn),
            titleBn: String(i.titleSnapshotBn),
            colorName: String(i.colorSnapshot),
            unitPrice: Number(i.unitPrice),
            quantity: Number(i.quantity),
          })),
          timeline: (data.statusHistory || []).map((h: Record<string, unknown>) => ({
            status: String(h.toStatus),
            note: String(h.note ?? ""),
            at: String(h.createdAt),
          })),
        });
        setLoading(false);
        return;
      }
    } catch {
      // Fallback to local sandbox order records
    }

    const found = localOrders.find(
      (o) =>
        o.orderNumber.toUpperCase() === orderNumber.trim().toUpperCase() &&
        o.customerEmail.toLowerCase() === email.trim().toLowerCase(),
    );

    if (found) {
      setResult(found);
    } else {
      setError(
        isBn
          ? "এই অর্ডার নম্বর ও ইমেইলে কোনো অর্ডার পাওয়া যায়নি।"
          : "No order matched that order number and email address.",
      );
    }
    setLoading(false);
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="text-center">
        <PackageSearch className="mx-auto h-8 w-8 text-accent" />
        <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink">
          {t("title")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      <form
        onSubmit={handleLookup}
        className="mt-8 grid gap-3 rounded-2xl border border-border bg-white p-6 sm:grid-cols-12"
      >
        <input
          type="text"
          required
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value)}
          placeholder="KVD-2026-1001"
          className="rounded-xl border border-border bg-canvas px-3.5 py-2.5 font-mono text-xs text-ink outline-none focus:border-accent sm:col-span-5"
        />
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="customer@kovadesk.demo"
          className="rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-xs text-ink outline-none focus:border-accent sm:col-span-5"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-ink px-4 py-2.5 text-xs font-semibold text-white hover:bg-ink/90 sm:col-span-2"
        >
          {loading ? "…" : t("lookupBtn")}
        </button>
      </form>

      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-center text-xs font-medium text-red-700">
          {error}
        </p>
      )}

      {result && (
        <div className="mt-6 rounded-2xl border border-border bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <p className="font-mono text-base font-bold text-ink">{result.orderNumber}</p>
              <p className="text-xs text-muted-foreground">
                {result.gateway} · Status:{" "}
                <span className="font-bold text-success">{result.status}</span>
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-display text-lg font-extrabold text-ink">
                {formatSingleCurrency(result.total, result.currency)}
              </span>
              <a
                href={`${API_BASE_URL}/orders/${encodeURIComponent(result.orderNumber)}/invoice?email=${encodeURIComponent(result.customerEmail)}`}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-ink hover:bg-secondary"
              >
                <FileText className="h-3.5 w-3.5" />
                PDF
              </a>
            </div>
          </div>

          <ol className="mt-5 space-y-3">
            {result.timeline.map((step, idx) => (
              <li key={idx} className="flex items-start gap-3 text-xs">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                <div>
                  <p className="font-bold text-ink">{step.status}</p>
                  <p className="text-muted-foreground">{step.note}</p>
                  <p className="font-mono text-[10px] text-muted-foreground">
                    {step.at.slice(0, 10)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
