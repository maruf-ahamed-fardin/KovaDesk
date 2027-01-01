import type { Metadata } from "next";
import { Inter, Noto_Sans_Bengali, Plus_Jakarta_Sans } from "next/font/google";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { AssistantDrawer } from "@/components/ai/AssistantDrawer";
import { VisualSearchModal } from "@/components/ai/VisualSearchModal";
import { CartDrawer } from "@/components/store/CartDrawer";
import { CommandPalette } from "@/components/store/CommandPalette";
import { CompareDrawer } from "@/components/store/CompareDrawer";
import { Footer } from "@/components/store/Footer";
import { Navbar } from "@/components/store/Navbar";
import { routing, type AppLocale } from "@/i18n/routing";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

const notoBengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-bengali",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const isBn = locale === "bn";

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: isBn
        ? "KovaDesk — মিনিমালিস্ট ডেস্ক সেটআপ ও স্টুডিও হার্ডওয়্যার"
        : "KovaDesk — Minimalist Desk Setup & Studio Hardware",
      template: "%s · KovaDesk",
    },
    description: isBn
      ? "এরগোনোমিক ওয়ালনাট ডেস্ক, গ্লেয়ার-ফ্রি লাইটিং এবং নীরব মেকানিক্যাল গিয়ার — AI কমপ্যাটিবিলিটি যাচাই ও USD/BDT চেকআউটসহ।"
      : "AI-native minimalist desk hardware D2C store with bilingual EN/BN experience, compatibility intelligence, and dual USD/BDT checkout.",
    manifest: "/manifest.webmanifest",
    alternates: {
      canonical: `/${locale}`,
      languages: {
        en: "/en",
        bn: "/bn",
        "x-default": "/en",
      },
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!routing.locales.includes(locale as AppLocale)) {
    notFound();
  }

  const typedLocale = locale as AppLocale;
  setRequestLocale(typedLocale);
  const messages = await getMessages();

  return (
    <html
      lang={typedLocale}
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${inter.variable} ${notoBengali.variable}`}
    >
      <body
        suppressHydrationWarning
        className="flex min-h-screen flex-col bg-canvas font-sans text-ink"
      >
        <NextIntlClientProvider messages={messages}>
          <Navbar locale={typedLocale} />
          <main className="flex-1">{children}</main>
          <Footer locale={typedLocale} />
          <CartDrawer locale={typedLocale} />
          <CompareDrawer locale={typedLocale} />
          <CommandPalette locale={typedLocale} />
          <AssistantDrawer locale={typedLocale} />
          <VisualSearchModal locale={typedLocale} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
