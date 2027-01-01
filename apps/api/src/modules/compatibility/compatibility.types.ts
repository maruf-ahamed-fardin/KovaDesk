export type CompatibilityStatus = "pass" | "warn" | "fail";

export interface CompatibilityCheckItem {
  code:
    | "CLAMP_FIT"
    | "USB_C_WATTAGE"
    | "FINISH_HARMONY"
    | "LIGHTING_BALANCE"
    | "BUNDLE_ELIGIBLE";
  status: CompatibilityStatus;
  titleEn: string;
  titleBn: string;
  detailEn: string;
  detailBn: string;
}

export interface EvaluatedVariantInput {
  variantId: string;
  sku: string;
  colorName: string;
  finish: string;
  productId: string;
  slug: string;
  titleEn: string;
  titleBn: string;
  category: string;
  specsJson: Record<string, unknown>;
}

export interface CompatibilityReport {
  overallStatus: CompatibilityStatus;
  score: number; // 0..100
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
