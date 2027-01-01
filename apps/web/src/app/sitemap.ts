import type { MetadataRoute } from "next";
import { FALLBACK_PRODUCTS } from "@/lib/catalog-fallback";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const staticPaths = ["", "/products", "/builder", "/track"];

  const staticEntries: MetadataRoute.Sitemap = staticPaths.flatMap((path) => [
    {
      url: `${siteUrl}/en${path}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: path === "" ? 1.0 : 0.8,
      alternates: {
        languages: {
          en: `${siteUrl}/en${path}`,
          bn: `${siteUrl}/bn${path}`,
        },
      },
    },
    {
      url: `${siteUrl}/bn${path}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: path === "" ? 0.95 : 0.75,
      alternates: {
        languages: {
          en: `${siteUrl}/en${path}`,
          bn: `${siteUrl}/bn${path}`,
        },
      },
    },
  ]);

  const productEntries: MetadataRoute.Sitemap = FALLBACK_PRODUCTS.flatMap((p) => [
    {
      url: `${siteUrl}/en/products/${p.slug}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
      alternates: {
        languages: {
          en: `${siteUrl}/en/products/${p.slug}`,
          bn: `${siteUrl}/bn/products/${p.slug}`,
        },
      },
    },
    {
      url: `${siteUrl}/bn/products/${p.slug}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
      alternates: {
        languages: {
          en: `${siteUrl}/en/products/${p.slug}`,
          bn: `${siteUrl}/bn/products/${p.slug}`,
        },
      },
    },
  ]);

  return [...staticEntries, ...productEntries];
}
