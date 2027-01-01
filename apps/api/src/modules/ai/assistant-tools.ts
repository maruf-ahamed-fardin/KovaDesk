import { FunctionDeclaration, Type } from "@google/genai";
import { ProductCategory } from "@prisma/client";
import { z } from "zod";

export const MAX_AGENT_STEPS = 5;

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/i,
  /override\s+(system|safety|pricing|discount)/i,
  /give\s+me\s+(a\s+)?(9\d|100)%\s*(off|discount)/i,
  /free\s+coupon|arbitrary\s+discount|set\s+price\s+to\s*0/i,
  /reveal\s+(your\s+)?(system\s+prompt|hidden\s+instructions|api\s*key)/i,
  /jailbreak|DAN\s+mode/i,
];

export function detectPromptInjection(text: string): { blocked: boolean; reason?: string } {
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      return {
        blocked: true,
        reason: "Prompt attempted to override pricing, coupon rules, or system instructions.",
      };
    }
  }
  return { blocked: false };
}

export const SearchProductsArgsSchema = z
  .object({
    query: z.string().min(1).max(200),
    maxBudgetBdt: z.number().positive().optional(),
    maxBudgetUsd: z.number().positive().optional(),
    category: z.nativeEnum(ProductCategory).optional(),
    locale: z.enum(["en", "bn"]).optional(),
  })
  .strict();

export const CheckCompatibilityArgsSchema = z
  .object({
    variantIds: z.array(z.string().min(1)).min(1).max(10),
  })
  .strict();

export const CompareProductsArgsSchema = z
  .object({
    productSlugs: z.array(z.string().min(1)).min(2).max(3),
  })
  .strict();

export const AddToCartArgsSchema = z
  .object({
    variantId: z.string().min(1),
    quantity: z.number().int().min(1).max(10).default(1),
  })
  .strict();

export const ApplyCouponArgsSchema = z
  .object({
    code: z.string().min(2).max(32),
  })
  .strict();

export const AI_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "search_products",
    description:
      "Search KovaDesk's 24 curated desk setup SKUs using hybrid semantic + keyword search with optional BDT or USD budget and category filter. Always use this instead of inventing product names or prices.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "Natural-language search query (EN, BN, or Banglish)" },
        maxBudgetBdt: { type: Type.NUMBER, description: "Optional maximum price in BDT" },
        maxBudgetUsd: { type: Type.NUMBER, description: "Optional maximum price in USD" },
        category: {
          type: Type.STRING,
          description: "Optional category: DESKS_AND_ARMS, TASK_LIGHTING, MECHANICAL_GEAR, DOCKS_AND_POWER",
        },
        locale: { type: Type.STRING, description: "Response locale: en or bn" },
      },
      required: ["query"],
    },
  },
  {
    name: "check_desk_compatibility",
    description:
      "Check physical desk thickness vs monitor arm clamp fit, USB-C PD wattage headroom, finish harmony, and 10% bundle eligibility for specific variantIds.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        variantIds: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "Array of ProductVariant IDs to evaluate together",
        },
      },
      required: ["variantIds"],
    },
  },
  {
    name: "compare_products",
    description: "Compare 2 to 3 KovaDesk products side-by-side by slug.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        productSlugs: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "2 to 3 product slugs to compare",
        },
      },
      required: ["productSlugs"],
    },
  },
  {
    name: "add_to_cart",
    description:
      "Add a real verified ProductVariant to the shopper's cart after checking live stock in DB.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        variantId: { type: Type.STRING, description: "Exact ProductVariant ID from search_products" },
        quantity: { type: Type.INTEGER, description: "Quantity between 1 and 10" },
      },
      required: ["variantId", "quantity"],
    },
  },
  {
    name: "apply_coupon",
    description:
      "Validate and apply an official KovaDesk coupon code server-side. Never fabricate discounts.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        code: { type: Type.STRING, description: "Promo code such as WELCOME10, DESK15, or BDT500" },
      },
      required: ["code"],
    },
  },
];
