import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  ArrowRight,
  CheckCircle2,
  Globe2,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { AiPromptStrip, SetupPresetsGrid } from "@/components/store/HomeInteractive";
import { ProductCard } from "@/components/store/ProductCard";
import type { AppLocale } from "@/i18n/routing";
import { fetchProducts, fetchSetupPresets } from "@/lib/api";

const CATEGORY_TILES = [
  {
    key: "DESKS_AND_ARMS",
    countEn: "6 pieces",
    countBn: "৬টি পণ্য",
    descEn: "Solid 30mm walnut standing desks, compact studio tops & gas-spring VESA clamp arms.",
    descBn: "৩০ মিমি সলিড ওয়ালনাট স্ট্যান্ডিং ডেস্ক, কমপ্যাক্ট ডেস্ক ও গ্যাস-স্প্রিং মনিটর আর্ম।",
  },
  {
    key: "TASK_LIGHTING",
    countEn: "6 pieces",
    countBn: "৬টি পণ্য",
    descEn: "Glare-free asymmetric monitor bars, CRI 97+ cantilever lamps & edge-lit video key lights.",
    descBn: "গ্লেয়ার-ফ্রি মনিটর লাইট বার, CRI 97+ আর্কিটেক্ট ল্যাম্প ও ভিডিও কি লাইট।",
  },
  {
    key: "MECHANICAL_GEAR",
    countEn: "6 pieces",
    countBn: "৬টি পণ্য",
    descEn: "Acoustic-damped 38 dB silent keyboards, CNC rotary macro pads & Merino felt mats.",
    descBn: "৩৮ ডেসিবেল সাইলেন্ট মেকানিক্যাল কিবোর্ড, রোটারি ম্যাক্রো প্যাড ও মেরিনো ফেল্ট ম্যাট।",
  },
  {
    key: "DOCKS_AND_POWER",
    countEn: "6 pieces",
    countBn: "৬টি পণ্য",
    descEn: "96W Thunderbolt 4 studio docks, 140W GaN PD 3.1 stations & under-desk cable spines.",
    descBn: "৯৬ ওয়াট থান্ডারবোল্ট ডক, ১৪০ ওয়াট GaN চার্জার ও আন্ডার-ডেস্ক ক্যাবল ম্যানেজমেন্ট।",
  },
] as const;

export default async function LocalizedHomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "bn" ? "bn" : "en") as AppLocale;
  setRequestLocale(typedLocale);
  const isBn = typedLocale === "bn";

  const [t, tCat, products, presets] = await Promise.all([
    getTranslations("home"),
    getTranslations("categories"),
    fetchProducts({ locale: typedLocale }),
    fetchSetupPresets(),
  ]);

  const featuredProducts = products.filter((p) => p.isFeatured).slice(0, 6);

  return (
    <div>
      {/* Bento Hero */}
      <section className="mx-auto max-w-6xl px-4 pb-12 pt-12 sm:px-6 sm:pt-16">
        <div className="grid items-stretch gap-5 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-3xl border border-border bg-white p-7 sm:p-10 lg:col-span-8">
            <div>
              <p className="mb-5 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-success">
                <span className="h-1.5 w-1.5 rounded-full bg-success" />
                {t("badge")}
              </p>
              <h1 className="font-display text-3xl font-extrabold leading-[1.08] tracking-tight text-ink sm:text-5xl">
                {t("heroTitle")}
              </h1>
              <p className="mt-5 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                {t("heroSubtitle")}
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href={`/${typedLocale}/products`}
                className="inline-flex items-center gap-2 rounded-xl bg-ink px-5 py-3 text-xs font-semibold text-white transition hover:bg-ink/90 sm:text-sm"
              >
                {t("ctaShop")}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href={`/${typedLocale}/builder`}
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-canvas px-5 py-3 text-xs font-semibold text-ink transition hover:bg-secondary sm:text-sm"
              >
                <SlidersHorizontal className="h-4 w-4 text-accent" />
                {t("ctaBuilder")}
              </Link>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-border bg-ink p-7 text-white lg:col-span-4">
            <div>
              <div className="flex items-center justify-between border-b border-white/15 pb-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  {t("specTitle")}
                </span>
                <ShieldCheck className="h-4 w-4 text-teal-400" />
              </div>
              <dl className="mt-5 space-y-4 text-xs sm:text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-slate-400">{isBn ? "ক্ল্যাম্প সীমা" : "Clamp Tolerance"}</dt>
                  <dd className="font-semibold text-white">15 – 55 mm</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-400">{isBn ? "PD ওয়াটেজ" : "PD Wattage Budget"}</dt>
                  <dd className="font-semibold text-white">Up to 140W</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-400">{isBn ? "কালার একুরেসি" : "Color Accuracy"}</dt>
                  <dd className="font-semibold text-white">CRI 95–97+</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-400">{isBn ? "অ্যাকোস্টিক নয়েজ" : "Acoustic Target"}</dt>
                  <dd className="font-semibold text-white">≤ 38 dB Silent</dd>
                </div>
              </dl>
            </div>

            <div className="mt-6 rounded-xl border border-white/10 bg-white/5 p-3.5 text-xs text-slate-300">
              {isBn
                ? "২+ ক্যাটাগরির কমপ্যাটিবল গিয়ার নিলেই কার্টে অটোমেটিক ১০% বান্ডেল ছাড়।"
                : "Pair any 2+ compatible categories to unlock an automatic 10% bundle discount at checkout."}
            </div>
          </div>
        </div>
      </section>

      {/* AI Setup Advisor Prompt Strip */}
      <section className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
        <AiPromptStrip locale={typedLocale} />
      </section>

      {/* Curated Setup Presets */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink">
              {t("presetsTitle")}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{t("presetsSubtitle")}</p>
          </div>
          <Link
            href={`/${typedLocale}/builder`}
            className="hidden text-xs font-semibold text-accent hover:underline sm:inline"
          >
            {t("ctaBuilder")} →
          </Link>
        </div>
        <SetupPresetsGrid presets={presets} locale={typedLocale} />
      </section>

      {/* Categories Bento */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <h2 className="mb-6 font-display text-2xl font-extrabold tracking-tight text-ink">
          {t("categoriesTitle")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CATEGORY_TILES.map((cat) => (
            <Link
              key={cat.key}
              href={`/${typedLocale}/products?category=${cat.key}`}
              className="group flex flex-col justify-between rounded-2xl border border-border bg-white p-5 transition hover:border-ink/40"
            >
              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-success">
                  <span>{isBn ? cat.countBn : cat.countEn}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-ink" />
                </div>
                <h3 className="mt-3 font-display text-base font-bold text-ink">
                  {tCat(cat.key)}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {isBn ? cat.descBn : cat.descEn}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Studio Flagships Grid */}
      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <div className="mb-6 flex items-end justify-between gap-4">
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            {t("featuredTitle")}
          </h2>
          <Link
            href={`/${typedLocale}/products`}
            className="text-xs font-semibold text-ink hover:text-accent"
          >
            {t("viewAll")} →
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {featuredProducts.map((product) => (
            <ProductCard key={product.slug} product={product} locale={typedLocale} />
          ))}
        </div>
      </section>

      {/* Trust Strip */}
      <section className="border-t border-border bg-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 md:grid-cols-3">
          <div>
            <CheckCircle2 className="h-5 w-5 text-success" />
            <h3 className="mt-3 font-display text-sm font-bold text-ink">
              {isBn ? "নিশ্চিত ফিট ও পাওয়ার যাচাই" : "Guaranteed Fit & Power Headroom"}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {isBn
                ? "চেকআউটের আগেই ডেস্কের পুরুত্ব, ক্ল্যাম্প মাপ ও USB-C ওয়াটেজ স্বয়ংক্রিয়ভাবে যাচাই হয়।"
                : "Every cart is checked against physical desk thickness, clamp specs, and USB-C PD wattage before checkout."}
            </p>
          </div>
          <div>
            <Globe2 className="h-5 w-5 text-accent" />
            <h3 className="mt-3 font-display text-sm font-bold text-ink">
              {isBn ? "দ্বিভাষিক গ্লোবাল ও লোকাল পেমেন্ট" : "Dual Global + Bangladesh Checkout"}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {isBn
                ? "ইংরেজি ও বাংলা স্টোরফ্রন্ট, Stripe (USD) এবং SSLCommerz / bKash (BDT) সাপোর্ট ও ফ্রোজেন PDF ইনভয়েস।"
                : "Seamless English/Bengali localization with Stripe (USD), SSLCommerz/bKash (BDT), and frozen-snapshot PDF invoices."}
            </p>
          </div>
          <div>
            <ShieldCheck className="h-5 w-5 text-ink" />
            <h3 className="mt-3 font-display text-sm font-bold text-ink">
              {isBn ? "তথ্যনির্ভর রিভিউ সারাংশ" : "Grounded Review Intelligence"}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {isBn
                ? "প্রতিটি AI রিভিউ পয়েন্টে ক্লিক করলেই মূল ভেরিফায়েড ক্রেতা রিভিউ হাইলাইট হয়।"
                : "Every summarized pro and note links directly to the verified buyer reviews backing it."}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
