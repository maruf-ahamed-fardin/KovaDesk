export type ProductCategory =
  | "DESKS_AND_ARMS"
  | "TASK_LIGHTING"
  | "MECHANICAL_GEAR"
  | "DOCKS_AND_POWER";

export type Currency = "USD" | "BDT";
export type Locale = "en" | "bn";

export interface ProductVariantDto {
  id: string;
  sku: string;
  colorName: string;
  colorHex: string;
  finish: string;
  stockQty: number;
  availableQty: number;
  priceDeltaUsd: number;
  priceDeltaBdt: number;
  restockEta: string | null;
  imageUrl: string;
}

export interface ProductReviewDto {
  id: string;
  rating: number;
  title: string | null;
  comment: string;
  isVerified: boolean;
  authorName: string;
  createdAt: string;
}

export interface ReviewSummaryJson {
  buyersLove: Array<{ pointEn: string; pointBn: string; sourceReviewIds: string[] }>;
  thingsToNote: Array<{ pointEn: string; pointBn: string; sourceReviewIds: string[] }>;
  updatedAt?: string;
}

export interface ProductDto {
  id: string;
  slug: string;
  titleEn: string;
  titleBn: string;
  descEn: string;
  descBn: string;
  category: ProductCategory;
  basePriceUsd: number;
  basePriceBdt: number;
  specsJson: Record<string, string | number | boolean>;
  hasTurntable360: boolean;
  media360Urls?: string[];
  galleryUrls: string[];
  altTextEn: string;
  altTextBn: string;
  tags: string[];
  isFeatured: boolean;
  avgRating: number;
  reviewCount: number;
  totalAvailableStock: number;
  reviewSummaryJson?: ReviewSummaryJson | null;
  variants: ProductVariantDto[];
  reviews?: ProductReviewDto[];
  jsonLd?: Record<string, unknown>;
}

export interface CompatibilityCheckItem {
  code: string;
  status: "pass" | "warn" | "fail";
  titleEn: string;
  titleBn: string;
  detailEn: string;
  detailBn: string;
}

export interface CompatibilityReport {
  overallStatus: "pass" | "warn" | "fail";
  score: number;
  checks: CompatibilityCheckItem[];
  bundleEligible: boolean;
  bundleDiscountPct: number;
  suggestedUpgrades: Array<{
    reasonEn: string;
    reasonBn: string;
    recommendedCategory: string;
    recommendedSlug?: string;
  }>;
  metrics: {
    deskThicknessMm: number | null;
    maxClampRequiredMm: number | null;
    totalPowerSupplyW: number;
    totalPowerDrawW: number;
    distinctCategories: number;
  };
}

export interface SetupPresetDto {
  id: string;
  slug: string;
  titleEn: string;
  titleBn: string;
  descEn: string;
  descBn: string;
  heroImageUrl: string;
  bundleDiscountPct: number;
  subtotalUsd: number;
  bundlePriceUsd: number;
  subtotalBdt: number;
  bundlePriceBdt: number;
  inStock: boolean;
  compatibility: CompatibilityReport;
  items: Array<{
    variantId: string;
    sku: string;
    productSlug: string;
    titleEn: string;
    titleBn: string;
    colorName: string;
    priceUsd: number;
    priceBdt: number;
    availableQty: number;
    imageUrl: string;
  }>;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: "CUSTOMER" | "ADMIN";
  locale: Locale;
  isDemo: boolean;
}
