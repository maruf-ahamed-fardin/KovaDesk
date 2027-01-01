import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { AiStatus, DetectedLang, OrderStatus, ProductCategory, Role } from "@prisma/client";
import {
  AiRateLimitGuard,
  AuthenticatedUser,
  CurrentUser,
  JwtAuthGuard,
  Roles,
  RolesGuard,
} from "../../common";
import { GeminiService } from "../ai/gemini.service";
import { AiTelemetryService } from "../ai/telemetry.service";
import { AuditService } from "../audit/audit.module";
import { PrismaService } from "../prisma/prisma.service";

export interface GeneratedProductDraft {
  slug: string;
  titleEn: string;
  titleBn: string;
  descEn: string;
  descBn: string;
  category: ProductCategory;
  basePriceUsd: number;
  basePriceBdt: number;
  altTextEn: string;
  altTextBn: string;
  tags: string[];
  specsJson: Record<string, string | number | boolean>;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gemini: GeminiService,
    private readonly telemetry: AiTelemetryService,
    private readonly audit: AuditService,
  ) {}

  async getAnalytics() {
    const [orders, products, lowStockVariants] = await Promise.all([
      this.prisma.order.findMany({
        select: { status: true, currency: true, totalAmount: true, createdAt: true },
      }),
      this.prisma.product.findMany({
        where: { isActive: true },
        select: { category: true },
      }),
      this.prisma.productVariant.findMany({
        where: { isActive: true, stockQty: { lte: 4 } },
        orderBy: { stockQty: "asc" },
        include: { product: { select: { slug: true, titleEn: true, titleBn: true } } },
      }),
    ]);

    const paidStatuses = new Set<OrderStatus>([
      OrderStatus.PAID,
      OrderStatus.PACKED,
      OrderStatus.SHIPPED,
      OrderStatus.DELIVERED,
    ]);

    let revenueUsd = 0;
    let revenueBdt = 0;
    const statusCounts: Record<string, number> = {};

    for (const o of orders) {
      statusCounts[o.status] = (statusCounts[o.status] ?? 0) + 1;
      if (paidStatuses.has(o.status)) {
        if (o.currency === "BDT") revenueBdt += Number(o.totalAmount);
        else revenueUsd += Number(o.totalAmount);
      }
    }

    const categoryCounts: Record<string, number> = {};
    for (const p of products) {
      categoryCounts[p.category] = (categoryCounts[p.category] ?? 0) + 1;
    }

    return {
      revenueUsd: Number(revenueUsd.toFixed(2)),
      revenueBdt: Math.round(revenueBdt),
      totalOrders: orders.length,
      activeProducts: products.length,
      statusCounts,
      categoryCounts,
      lowStockVariants: lowStockVariants.map((v) => ({
        id: v.id,
        sku: v.sku,
        colorName: v.colorName,
        stockQty: v.stockQty,
        availableQty: Math.max(0, v.stockQty - v.reservedQty),
        productSlug: v.product.slug,
        titleEn: v.product.titleEn,
      })),
    };
  }

  async getAiObservability() {
    const logs = await this.prisma.aiTelemetryLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 500,
    });

    const totalQueries = logs.length;
    const langMix: Record<DetectedLang, number> = { en: 0, bn: 0, banglish: 0 };
    const toolCounts: Record<string, number> = {};
    let ttftSum = 0;
    let ttftCount = 0;
    let latencySum = 0;
    let totalCostUsd = 0;
    let blockedCount = 0;
    let errorCount = 0;

    const zeroResultMap = new Map<string, number>();

    for (const log of logs) {
      langMix[log.detectedLang] = (langMix[log.detectedLang] ?? 0) + 1;
      latencySum += log.totalLatencyMs;
      totalCostUsd += Number(log.estimatedCostUsd);
      if (log.ttftMs !== null) {
        ttftSum += log.ttftMs;
        ttftCount++;
      }
      if (log.status === AiStatus.BLOCKED) blockedCount++;
      if (log.status === AiStatus.ERROR) errorCount++;

      for (const tool of log.toolsCalled) {
        toolCounts[tool] = (toolCounts[tool] ?? 0) + 1;
      }

      if (log.resultCount === 0 && log.queryText && log.status === AiStatus.OK) {
        const key = log.queryText.trim().toLowerCase();
        zeroResultMap.set(key, (zeroResultMap.get(key) ?? 0) + 1);
      }
    }

    const zeroResultQueries = Array.from(zeroResultMap.entries())
      .map(([query, count]) => ({ query, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      totalQueries,
      avgTtftMs: ttftCount > 0 ? Math.round(ttftSum / ttftCount) : 0,
      avgLatencyMs: totalQueries > 0 ? Math.round(latencySum / totalQueries) : 0,
      totalEstimatedCostUsd: Number(totalCostUsd.toFixed(6)),
      blockedCount,
      errorCount,
      langMix,
      toolCounts,
      zeroResultQueries,
      recentLogs: logs.slice(0, 20),
    };
  }

  getAuditLogs() {
    return this.prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { actor: { select: { email: true, name: true, role: true } } },
    });
  }

  getOrders() {
    return this.prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { items: true, statusHistory: { orderBy: { createdAt: "asc" } } },
    });
  }

  getCoupons() {
    return this.prisma.coupon.findMany({ orderBy: { createdAt: "desc" } });
  }

  async generateProductDraft(
    shortName: string,
    file: Express.Multer.File | undefined,
    actor: AuthenticatedUser,
  ) {
    const startedAt = Date.now();
    const trimmed = shortName?.trim();
    if (!trimmed || trimmed.length < 2) {
      throw new BadRequestException({
        code: "SHORT_NAME_REQUIRED",
        message: "Provide a short product name alongside an optional studio photo.",
      });
    }

    const slug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const prompt = `You are KovaDesk's merchandising AI Co-pilot. Create an industrial-luxury bilingual (English + Bengali) product listing draft for: "${trimmed}".
Return STRICT JSON with exact keys:
{
  "slug": "${slug}",
  "titleEn": "concise studio hardware title",
  "titleBn": "natural Bengali title",
  "descEn": "2 crisp hardware-focused sentences",
  "descBn": "natural Bengali translation",
  "category": "DESKS_AND_ARMS | TASK_LIGHTING | MECHANICAL_GEAR | DOCKS_AND_POWER",
  "basePriceUsd": 99,
  "basePriceBdt": 11800,
  "altTextEn": "accessible alt text for main product photo",
  "altTextBn": "accessible Bengali alt text",
  "tags": ["5 lowercase search tags including helpful Banglish terms"],
  "specsJson": { "finish": "matte-black", "warrantyMonths": 24 }
}`;

    let draft: GeneratedProductDraft | null = null;
    let promptTokens = 0;
    let completionTokens = 0;

    if (this.gemini.isConfigured()) {
      const inlineImage =
        file && file.buffer?.length
          ? { mimeType: file.mimetype || "image/jpeg", base64: file.buffer.toString("base64") }
          : undefined;
      const res = await this.gemini.generateJson<GeneratedProductDraft>(prompt, inlineImage);
      draft = res.data;
      promptTokens = res.promptTokens;
      completionTokens = res.completionTokens;
    }

    if (!draft) {
      draft = {
        slug: slug || "kova-studio-draft",
        titleEn: `${trimmed} — Studio Edition`,
        titleBn: `${trimmed} — স্টুডিও এডিশন`,
        descEn: `Precision-engineered ${trimmed} built in matte anodized aluminum for calm, clutter-free minimalist desks. Verified for seamless KovaDesk ergonomic and power compatibility.`,
        descBn: `মিনিমালিস্ট স্টুডিও ডেস্কের জন্য ম্যাট অ্যালুমিনিয়ামে তৈরি প্রিমিয়াম ${trimmed}। কোভাডেস্কের এরগোনোমিক ও পাওয়ার স্পেকসের সাথে সম্পূর্ণ সামঞ্জস্যপূর্ণ।`,
        category: ProductCategory.MECHANICAL_GEAR,
        basePriceUsd: 129,
        basePriceBdt: 15400,
        altTextEn: `Studio photograph of ${trimmed} in matte obsidian finish`,
        altTextBn: `ম্যাট অবসিডিয়ান ফিনিশে ${trimmed}-এর স্টুডিও ছবি`,
        tags: [slug, "minimalist", "studio", "desk setup", "ergonomic"],
        specsJson: {
          finish: "matte-black",
          weightKg: 0.65,
          warrantyMonths: 24,
        },
      };
    }

    const totalLatencyMs = Date.now() - startedAt;
    await this.telemetry.record({
      endpoint: "POST /admin/ai/generate-product",
      queryText: trimmed,
      toolsCalled: ["admin_vision_copilot"],
      resultCount: 1,
      totalLatencyMs,
      promptTokens,
      completionTokens,
      estimatedCostUsd: this.gemini.estimateCostUsd(promptTokens, completionTokens),
      status: AiStatus.OK,
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorIsDemo: actor.isDemo,
      action: "ADMIN_COPILOT_PREVIEW",
      entityType: "PRODUCT_DRAFT",
      metadata: { shortName: trimmed, hasImage: Boolean(file) },
    });

    return {
      previewOnly: true,
      demoReadOnly: actor.isDemo,
      draft,
      latencyMs: totalLatencyMs,
    };
  }
}

@ApiTags("Admin Portal & Observability")
@ApiBearerAuth("JWT-auth")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller("admin")
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get("analytics")
  @ApiOperation({ summary: "Admin: revenue, order breakdown, category counts, and low-stock alerts" })
  getAnalytics() {
    return this.admin.getAnalytics();
  }

  @Get("ai-observability")
  @ApiOperation({
    summary: "Admin: AI query volume, EN/BN/Banglish mix, tool calls, TTFT, cost, and zero-result searches",
  })
  getAiObservability() {
    return this.admin.getAiObservability();
  }

  @Get("audit-logs")
  @ApiOperation({ summary: "Admin: inspect admin mutations and blocked Demo Sandbox attempts" })
  getAuditLogs() {
    return this.admin.getAuditLogs();
  }

  @Get("orders")
  @ApiOperation({ summary: "Admin: list recent customer orders" })
  getOrders() {
    return this.admin.getOrders();
  }

  @Get("coupons")
  @ApiOperation({ summary: "Admin: list active & archived coupons" })
  getCoupons() {
    return this.admin.getCoupons();
  }

  @Post("ai/generate-product")
  @UseGuards(AiRateLimitGuard)
  @UseInterceptors(FileInterceptor("image", { limits: { fileSize: 5 * 1024 * 1024 } }))
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        shortName: { type: "string" },
        image: { type: "string", format: "binary" },
      },
      required: ["shortName"],
    },
  })
  @ApiOperation({
    summary:
      "Admin AI Co-pilot: generate editable EN/BN SEO + specsJson + altText draft preview (allowed in Demo Sandbox)",
  })
  generateProduct(
    @Body("shortName") shortName: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.generateProductDraft(shortName, file, user);
  }
}

@Module({
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
