import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import type { AppLocale } from "@/i18n/routing";
import { fetchProducts, fetchSetupPresets } from "@/lib/api";
import { BuilderClient } from "./BuilderClient";

export const metadata: Metadata = {
  title: "Desk Compatibility Visualizer",
  description:
    "Verify desk clamp thickness, USB-C wattage headroom, and studio finish harmony before checkout.",
};

export default async function BuilderPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "bn" ? "bn" : "en") as AppLocale;
  setRequestLocale(typedLocale);

  const [products, presets] = await Promise.all([
    fetchProducts({ locale: typedLocale }),
    fetchSetupPresets(),
  ]);

  return <BuilderClient products={products} presets={presets} locale={typedLocale} />;
}
