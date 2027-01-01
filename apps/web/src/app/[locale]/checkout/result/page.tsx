"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { CheckCircle2, FileText, XCircle } from "lucide-react";
import { Suspense } from "react";
import { API_BASE_URL } from "@/lib/api";

function ResultBody() {
  const params = useParams<{ locale: string }>();
  const locale = params?.locale === "bn" ? "bn" : "en";
  const isBn = locale === "bn";
  const sp = useSearchParams();
  const status = sp.get("status") ?? "success";
  const order = sp.get("order") ?? "";
  const gateway = sp.get("gateway") ?? "stripe";

  const isSuccess = status === "success" || status === "sandbox_ready";

  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <div className="rounded-3xl border border-border bg-white p-8">
        {isSuccess ? (
          <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
        ) : (
          <XCircle className="mx-auto h-12 w-12 text-red-600" />
        )}

        <h1 className="mt-4 font-display text-2xl font-extrabold text-ink">
          {isSuccess
            ? isBn
              ? "অর্ডার নিশ্চিত হয়েছে!"
              : "Order Confirmed"
            : isBn
              ? "পেমেন্ট সম্পন্ন হয়নি"
              : "Payment Not Completed"}
        </h1>

        {order && (
          <p className="mt-2 font-mono text-sm font-semibold text-accent">{order}</p>
        )}

        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          {isSuccess
            ? isBn
              ? `${gateway.toUpperCase()} গেটওয়ে দিয়ে অর্ডারটি যাচাই হয়েছে। অ্যাকাউন্ট পেজ থেকে অর্ডার টাইমলাইন ও PDF ইনভয়েস ডাউনলোড করতে পারবেন।`
              : `Confirmed via ${gateway.toUpperCase()}. View your chronological status timeline or download your frozen-snapshot PDF invoice below.`
            : isBn
              ? "রিজার্ভ করা স্টক নিরাপদে মুক্ত করা হয়েছে। চাইলে আবার চেষ্টা করতে পারেন।"
              : "Any reserved stock has been safely released. You can retry checkout anytime."}
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href={`/${locale}/account`}
            className="rounded-xl bg-ink px-5 py-2.5 text-xs font-semibold text-white hover:bg-ink/90"
          >
            {isBn ? "অর্ডার টাইমলাইন দেখুন" : "View Order Timeline"}
          </Link>
          {order && isSuccess && (
            <a
              href={`${API_BASE_URL}/orders/${encodeURIComponent(order)}/invoice`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-canvas px-4 py-2.5 text-xs font-semibold text-ink hover:bg-secondary"
            >
              <FileText className="h-3.5 w-3.5" />
              {isBn ? "PDF ইনভয়েস" : "Download PDF"}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CheckoutResultPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-sm">Loading order status…</div>}>
      <ResultBody />
    </Suspense>
  );
}
