import {
  Body,
  Controller,
  Global,
  Injectable,
  Logger,
  Module,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from "@nestjs/swagger";
import { OrderStatus, Prisma, Role } from "@prisma/client";
import { Type } from "class-transformer";
import { IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from "class-validator";
import {
  AuthenticatedUser,
  CurrentUser,
  JwtAuthGuard,
  Roles,
  RolesGuard,
} from "../../common";
import { GeminiService } from "../ai/gemini.service";
import { PrismaService } from "../prisma/prisma.service";

export interface GroundedReviewPoint {
  pointEn: string;
  pointBn: string;
  sourceReviewIds: string[];
}

export interface GroundedReviewSummary {
  buyersLove: GroundedReviewPoint[];
  thingsToNote: GroundedReviewPoint[];
  updatedAt: string;
}

export class CreateReviewDto {
  @ApiProperty({ minimum: 1, maximum: 5, example: 5 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @ApiPropertyOptional({ example: "Whisper quiet for 2am coding" })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string;

  @ApiProperty({ example: "Zero rattle stabilizers and super smooth silent linears." })
  @IsString()
  @MinLength(8)
  @MaxLength(1000)
  comment: string;
}

/**
 * Strictly strips any hallucinated or cross-product review IDs from LLM output
 * so every UI citation badge links to a verified review belonging to this product.
 */
export function sanitizeGroundedSummary(
  raw: Partial<GroundedReviewSummary>,
  validReviewIds: Set<string>,
): GroundedReviewSummary {
  const cleanList = (items: unknown): GroundedReviewPoint[] => {
    if (!Array.isArray(items)) return [];
    return items
      .map((entry) => {
        if (!entry || typeof entry !== "object") return null;
        const rec = entry as Record<string, unknown>;
        const pointEn = typeof rec.pointEn === "string" ? rec.pointEn.trim() : "";
        const pointBn = typeof rec.pointBn === "string" ? rec.pointBn.trim() : pointEn;
        const rawIds = Array.isArray(rec.sourceReviewIds) ? rec.sourceReviewIds : [];
        const verifiedIds = rawIds
          .filter((id): id is string => typeof id === "string" && validReviewIds.has(id));
        if (!pointEn || verifiedIds.length === 0) return null;
        return { pointEn, pointBn: pointBn || pointEn, sourceReviewIds: verifiedIds };
      })
      .filter((x): x is GroundedReviewPoint => x !== null)
      .slice(0, 4);
  };

  return {
    buyersLove: cleanList(raw.buyersLove),
    thingsToNote: cleanList(raw.thingsToNote),
    updatedAt: new Date().toISOString(),
  };
}

@Injectable()
export class ReviewsService {
  private readonly logger = new Logger(ReviewsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gemini: GeminiService,
  ) {}

  async createReview(productId: string, user: AuthenticatedUser, dto: CreateReviewDto) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      throw new NotFoundException({ code: "PRODUCT_NOT_FOUND", message: "Product not found." });
    }

    const purchased = await this.prisma.order.findFirst({
      where: {
        userId: user.id,
        status: { in: [OrderStatus.PAID, OrderStatus.PACKED, OrderStatus.SHIPPED, OrderStatus.DELIVERED] },
        items: { some: { variant: { productId } } },
      },
      select: { id: true },
    });

    const review = await this.prisma.review.create({
      data: {
        productId,
        userId: user.id,
        rating: dto.rating,
        title: dto.title?.trim() || null,
        comment: dto.comment.trim(),
        isVerified: Boolean(purchased) || user.isDemo,
      },
    });

    // Refresh grounded summary asynchronously without blocking the review response
    void this.summarizeProductReviews(productId).catch((err) => {
      this.logger.warn(
        `Async review summary skipped for ${productId}: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    });

    return review;
  }

  async summarizeProductReviews(productId: string): Promise<GroundedReviewSummary | null> {
    const reviews = await this.prisma.review.findMany({
      where: { productId, isVerified: true },
      orderBy: { createdAt: "desc" },
      take: 30,
    });

    if (reviews.length === 0) return null;

    const validIds = new Set(reviews.map((r) => r.id));
    let summary: GroundedReviewSummary | null = null;

    if (this.gemini.isConfigured()) {
      const reviewBlock = reviews
        .map((r) => `[id=${r.id}] (${r.rating}/5) ${r.title ?? ""}: ${r.comment}`)
        .join("\n");

      const prompt = `Summarize these verified KovaDesk customer reviews into concise "buyersLove" (pros) and "thingsToNote" (tradeoffs/tips).
Every bullet MUST cite 1+ exact review IDs from the list below inside sourceReviewIds. Do NOT invent IDs or facts.
Return STRICT JSON:
{
  "buyersLove": [{ "pointEn": "...", "pointBn": "...", "sourceReviewIds": ["..."] }],
  "thingsToNote": [{ "pointEn": "...", "pointBn": "...", "sourceReviewIds": ["..."] }]
}
Reviews:
${reviewBlock}`;

      const res = await this.gemini.generateJson<Partial<GroundedReviewSummary>>(prompt);
      if (res.data) {
        summary = sanitizeGroundedSummary(res.data, validIds);
      }
    }

    if (!summary || (summary.buyersLove.length === 0 && summary.thingsToNote.length === 0)) {
      const positives = reviews.filter((r) => r.rating >= 4).slice(0, 2);
      const notes = reviews.filter((r) => r.rating <= 4).slice(0, 1);
      summary = sanitizeGroundedSummary(
        {
          buyersLove: positives.map((r) => ({
            pointEn: r.title || r.comment.slice(0, 90),
            pointBn: r.title || r.comment.slice(0, 90),
            sourceReviewIds: [r.id],
          })),
          thingsToNote: notes.map((r) => ({
            pointEn: r.comment.slice(0, 100),
            pointBn: r.comment.slice(0, 100),
            sourceReviewIds: [r.id],
          })),
        },
        validIds,
      );
    }

    await this.prisma.product.update({
      where: { id: productId },
      data: { reviewSummaryJson: summary as unknown as Prisma.InputJsonValue },
    });

    return summary;
  }
}

@ApiTags("Reviews & Grounded Summaries")
@Controller()
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Post("products/:id/reviews")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth("JWT-auth")
  @ApiOperation({ summary: "Submit a product review and trigger grounded AI citation summary" })
  create(
    @Param("id") productId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviews.createReview(productId, user, dto);
  }

  @Post("admin/products/:id/summarize-reviews")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth("JWT-auth")
  @ApiOperation({ summary: "Admin: refresh grounded AI review summary with verified citations" })
  summarize(@Param("id") productId: string) {
    return this.reviews.summarizeProductReviews(productId);
  }
}

@Global()
@Module({
  controllers: [ReviewsController],
  providers: [ReviewsService],
  exports: [ReviewsService],
})
export class ReviewsModule {}
