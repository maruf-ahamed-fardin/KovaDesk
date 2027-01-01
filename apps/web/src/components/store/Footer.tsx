import Link from "next/link";
import type { Locale } from "@/lib/types";

export function Footer({ locale }: { locale: Locale }) {
  const isBn = locale === "bn";

  return (
    <footer className="border-t border-border bg-white">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded bg-ink text-xs font-extrabold text-white">
                K
              </span>
              <span className="font-display text-sm font-extrabold text-ink">KovaDesk</span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              {isBn
                ? "২৪টি বাছাইকৃত এরগোনোমিক ডেস্ক, টাস্ক লাইটিং ও মেকানিক্যাল গিয়ার — কমপ্যাটিবিলিটি যাচাইকৃত।"
                : "24 curated ergonomic desks, precision task lights, and mechanical gear — engineered and verified to work together."}
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
              {isBn ? "স্টোর" : "Storefront"}
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
              <li>
                <Link href={`/${locale}/products`} className="hover:text-ink">
                  {isBn ? "সব ২৪টি পণ্য" : "All 24 Curated SKUs"}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/builder`} className="hover:text-ink">
                  {isBn ? "ডেস্ক কমপ্যাটিবিলিটি বিল্ডার" : "Desk Compatibility Builder"}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/track`} className="hover:text-ink">
                  {isBn ? "পাবলিক অর্ডার ট্র্যাকিং" : "Public Order Lookup"}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
              {isBn ? "অ্যাকাউন্ট" : "Customer Care"}
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
              <li>
                <Link href={`/${locale}/account`} className="hover:text-ink">
                  {isBn ? "অর্ডার ও PDF ইনভয়েস" : "Orders & PDF Invoices"}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/checkout`} className="hover:text-ink">
                  {isBn ? "চেকআউট (USD / BDT)" : "Dual Checkout (USD / BDT)"}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
              {isBn ? "পেমেন্ট ও ওয়ারেন্টি" : "Payments & Warranty"}
            </h3>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              Stripe Checkout (USD) · SSLCommerz / bKash Sandbox (BDT) · 2-Year Studio Hardware
              Warranty.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-border pt-6 text-[11px] text-muted-foreground sm:flex-row sm:items-center">
          <p>© 2026 KovaDesk. {isBn ? "সর্বস্বত্ব সংরক্ষিত।" : "All rights reserved."}</p>
          <p>English / বাংলা · USD / BDT</p>
        </div>
      </div>
    </footer>
  );
}
