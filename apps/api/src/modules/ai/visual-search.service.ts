import { BadRequestException, Injectable } from "@nestjs/common";
import { AiStatus, DetectedLang, Locale } from "@prisma/client";
import { ProductsService } from "../products/products.service";
import { GeminiService } from "./gemini.service";
import { AiTelemetryService } from "./telemetry.service";

export interface DeskVisionAnalysis {
  deskMaterial: string;
  colorTone: string;
  lightingStatus: string;
  missingItems: string[];
  styleTags: string[];
  searchQueries: string[];
  summaryEn: string;
  summaryBn: string;
}

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

@Injectable()
export class VisualSearchService {
  constructor(
    private readonly gemini: GeminiService,
    private readonly products: ProductsService,
    private readonly telemetry: AiTelemetryService,
  ) {}

  async searchByDeskImage(
    file: Express.Multer.File | undefined,
    locale: Locale = Locale.en,
  ) {
    const startedAt = Date.now();
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException({
        code: "MISSING_IMAGE",
        message: "Upload a JPEG, PNG, or WebP desk photo (max 5 MB).",
      });
    }
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException({
        code: "UNSUPPORTED_IMAGE_TYPE",
        message: "Only JPEG, PNG, and WebP images are supported for visual desk search.",
      });
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new BadRequestException({
        code: "IMAGE_TOO_LARGE",
        message: "Image exceeds the 5 MB limit.",
      });
    }

    // Step 1: Gemini Vision -> Structured Desk Intent JSON
    const visionPrompt = `Analyze this workspace/desk setup photo for KovaDesk (a minimalist desk hardware brand selling ergonomic desks, monitor arms, monitor light bars, lamps, silent mechanical keyboards, wool desk mats, Thunderbolt docks, and GaN chargers).
Return STRICT JSON with exact keys:
{
  "deskMaterial": "walnut | oak | matte-black | white | unknown",
  "colorTone": "dark-warm | dark-cool | light-minimal | mixed",
  "lightingStatus": "dim-needs-task-light | harsh-glare | balanced",
  "missingItems": ["e.g. monitor light bar", "desk mat", "cable tray"],
  "styleTags": ["minimalist", "studio", "coding"],
  "searchQueries": ["2 to 3 short English catalog search phrases targeting the best upgrades"],
  "summaryEn": "1-2 concise sentences describing the desk and top upgrade opportunity",
  "summaryBn": "Natural Bengali translation of summaryEn"
}`;

    let analysis: DeskVisionAnalysis | null = null;
    let promptTokens = 0;
    let completionTokens = 0;

    if (this.gemini.isConfigured()) {
      const visionRes = await this.gemini.generateJson<DeskVisionAnalysis>(visionPrompt, {
        mimeType: file.mimetype,
        base64: file.buffer.toString("base64"),
      });
      analysis = visionRes.data;
      promptTokens = visionRes.promptTokens;
      completionTokens = visionRes.completionTokens;
    }

    // Clean deterministic fallback if GEMINI_API_KEY is unset
    if (!analysis) {
      analysis = {
        deskMaterial: "walnut",
        colorTone: "dark-warm",
        lightingStatus: "dim-needs-task-light",
        missingItems: ["glare-free monitor light bar", "wool felt desk mat", "under-desk cable tray"],
        styleTags: ["minimalist", "studio", "coding"],
        searchQueries: ["monitor light bar", "silent mechanical keyboard", "felt desk mat"],
        summaryEn:
          "Warm minimalist workspace detected — adding glare-free asymmetric lighting, acoustic wool felt, and a quiet 75% keyboard elevates focus cleanly.",
        summaryBn:
          "মিনিমালিস্ট ওয়ার্ম ওয়ার্কস্পেস শনাক্ত হয়েছে — গ্লেয়ার-ফ্রি মনিটর লাইট বার, মেরিনো ফেল্ট ম্যাট ও সাইলেন্ট ৭৫% কিবোর্ড আপনার সেটআপে দারুণ মানাবে।",
      };
    }

    // Step 2: Run Hybrid RRF Search across extracted upgrade queries
    const queryList = (analysis.searchQueries?.length ? analysis.searchQueries : ["light bar", "keyboard"]).slice(0, 3);
    const seen = new Set<string>();
    const matches: Array<{
      product: Awaited<ReturnType<ProductsService["findAll"]>>["items"][number];
      reasonEn: string;
      reasonBn: string;
    }> = [];

    for (const q of queryList) {
      const res = await this.products.findAll({ q, locale });
      for (const item of res.items.slice(0, 2)) {
        if (!seen.has(item.id) && matches.length < 5) {
          seen.add(item.id);
          matches.push({
            product: item,
            reasonEn: `Matches your ${analysis.colorTone} ${analysis.deskMaterial} desk (${q}).`,
            reasonBn: `আপনার ${analysis.deskMaterial} ডেস্কের সাথে মানানসই (${q})।`,
          });
        }
      }
    }

    const totalLatencyMs = Date.now() - startedAt;
    await this.telemetry.record({
      endpoint: "POST /products/visual-search",
      locale,
      detectedLang: locale === Locale.bn ? DetectedLang.bn : DetectedLang.en,
      queryText: queryList.join(" | "),
      toolsCalled: ["vision_extract", "hybrid_rrf_search"],
      resultCount: matches.length,
      totalLatencyMs,
      promptTokens,
      completionTokens,
      estimatedCostUsd: this.gemini.estimateCostUsd(promptTokens, completionTokens),
      status: AiStatus.OK,
    });

    return {
      pipeline: this.gemini.isConfigured() ? "gemini-vision-2step-rrf" : "fallback-2step-rrf",
      analysis,
      matches,
      latencyMs: totalLatencyMs,
    };
  }
}
