import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/i18n/routing";
import { fetchProducts } from "@/lib/api";
import { CatalogClient } from "./CatalogClient";

export default async function CatalogPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "bn" ? "bn" : "en") as AppLocale;
  setRequestLocale(typedLocale);

  const products = await fetchProducts({ locale: typedLocale });

  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-6 py-16 text-sm">Loading catalog…</div>}>
      <CatalogClient initialProducts={products} locale={typedLocale} />
    </Suspense>
  );
}
