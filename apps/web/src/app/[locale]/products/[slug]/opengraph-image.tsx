import { ImageResponse } from "next/og";
import { FALLBACK_PRODUCTS } from "@/lib/catalog-fallback";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function ProductOgImage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const product = FALLBACK_PRODUCTS.find((p) => p.slug === slug);
  const title = product ? product.titleEn : "KovaDesk Studio Hardware";
  const sku = product?.variants[0]?.sku ?? "KOVADESK";
  const priceLabel = product
    ? locale === "bn"
      ? `BDT ${product.basePriceBdt.toLocaleString("en-US")}`
      : `$${product.basePriceUsd}`
    : "$99";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0F172A",
          color: "#F8FAFC",
          padding: "64px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "10px",
                backgroundColor: "#4F46E5",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "24px",
                fontWeight: 800,
              }}
            >
              K
            </div>
            <span style={{ fontSize: "28px", fontWeight: 800 }}>KovaDesk</span>
          </div>
          <span
            style={{
              fontSize: "18px",
              color: "#5EEAD4",
              border: "1px solid #0F766E",
              borderRadius: "999px",
              padding: "8px 18px",
            }}
          >
            {sku}
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ fontSize: "56px", fontWeight: 800, lineHeight: 1.1 }}>{title}</div>
          <div style={{ fontSize: "24px", color: "#94A3B8" }}>
            Verified Clamp Clearance · USB-C Wattage Checked · 10% Compatible Bundle
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: "40px", fontWeight: 800, color: "#FFFFFF" }}>{priceLabel}</span>
          <span style={{ fontSize: "20px", color: "#A5B4FC" }}>
            English / বাংলা · Stripe USD · SSLCommerz BDT
          </span>
        </div>
      </div>
    ),
    { ...size },
  );
}
