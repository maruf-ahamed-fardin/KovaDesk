import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { routing, type AppLocale } from "@/i18n/routing";
import { fetchProductBySlug } from "@/lib/api";
import { FALLBACK_PRODUCTS } from "@/lib/catalog-fallback";
import { PdpClient } from "./PdpClient";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    FALLBACK_PRODUCTS.map((p) => ({ locale, slug: p.slug })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const typedLocale = (locale === "bn" ? "bn" : "en") as AppLocale;
  const product = await fetchProductBySlug(slug, typedLocale);
  if (!product) return { title: "Product Not Found" };

  const title = typedLocale === "bn" ? product.titleBn : product.titleEn;
  const description = typedLocale === "bn" ? product.descBn : product.descEn;

  return {
    title,
    description,
    alternates: {
      canonical: `/${typedLocale}/products/${slug}`,
      languages: {
        en: `/en/products/${slug}`,
        bn: `/bn/products/${slug}`,
        "x-default": `/en/products/${slug}`,
      },
    },
    openGraph: {
      title,
      description,
      type: "website",
      url: `${siteUrl}/${typedLocale}/products/${slug}`,
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const typedLocale = (locale === "bn" ? "bn" : "en") as AppLocale;
  setRequestLocale(typedLocale);

  const product = await fetchProductBySlug(slug, typedLocale);
  if (!product) {
    notFound();
  }

  const productName = typedLocale === "bn" ? product.titleBn : product.titleEn;
  const productDesc = typedLocale === "bn" ? product.descBn : product.descEn;

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: productName,
    description: productDesc,
    sku: product.variants[0]?.sku ?? product.slug,
    image: product.galleryUrls,
    brand: { "@type": "Brand", name: "KovaDesk" },
    offers: {
      "@type": "Offer",
      url: `${siteUrl}/${typedLocale}/products/${product.slug}`,
      priceCurrency: typedLocale === "bn" ? "BDT" : "USD",
      price: typedLocale === "bn" ? product.basePriceBdt : product.basePriceUsd,
      availability:
        product.totalAvailableStock > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
    },
    ...(product.reviewCount > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: product.avgRating,
            reviewCount: product.reviewCount,
          },
        }
      : {}),
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "KovaDesk", item: `${siteUrl}/${typedLocale}` },
      {
        "@type": "ListItem",
        position: 2,
        name: typedLocale === "bn" ? "ক্যাটালগ" : "Catalog",
        item: `${siteUrl}/${typedLocale}/products`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: productName,
        item: `${siteUrl}/${typedLocale}/products/${product.slug}`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <PdpClient product={product} locale={typedLocale} />
    </>
  );
}
