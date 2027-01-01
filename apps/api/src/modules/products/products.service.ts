import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { AiStatus, Currency, Locale, Prisma } from "@prisma/client";
import type { AuthenticatedUser } from "../../common";
import { QueuesService } from "../../queues/queues.module";
import { formatVectorSql } from "../ai/embeddings.service";
import { GeminiService } from "../ai/gemini.service";
import { normalizeSearchQuery } from "../ai/lang-normalizer";
import { AiTelemetryService } from "../ai/telemetry.service";
import { AuditService } from "../audit/audit.module";
import { CompatibilityService } from "../compatibility/compatibility.service";
import { PrismaService } from "../prisma/prisma.service";
import {
  CreateProductDto,
  QueryProductsDto,
  UpdateProductDto,
} from "./dto/products.dto";

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly compatibility: CompatibilityService,
    private readonly audit: AuditService,
    private readonly gemini: GeminiService,
    private readonly telemetry: AiTelemetryService,
    private readonly queues: QueuesService,
  ) {}

  async findAll(query: QueryProductsDto) {
    const currency = query.currency ?? Currency.USD;
    const where: Prisma.ProductWhereInput = { isActive: true };

    if (query.category) {
      where.category = query.category;
    }

    if (query.min !== undefined || query.max !== undefined) {
      const priceFilter: Prisma.DecimalFilter = {};
      if (query.min !== undefined) priceFilter.gte = query.min;
      if (query.max !== undefined) priceFilter.lte = query.max;
      if (currency === Currency.BDT) {
        where.basePriceBdt = priceFilter;
      } else {
        where.basePriceUsd = priceFilter;
      }
    }

    if (query.color || query.inStock === "true") {
      where.variants = {
        some: {
          isActive: true,
          ...(query.color
            ? {
                OR: [
                  { colorName: { contains: query.color, mode: "insensitive" } },
                  { finish: { contains: query.color, mode: "insensitive" } },
                ],
              }
            : {}),
          ...(query.inStock === "true" ? { stockQty: { gt: 0 } } : {}),
        },
      };
    }

    // Hybrid RRF Search (pgvector 768-dim cosine + PostgreSQL tsvector) with EN/BN/Banglish intent
    const searchStart = Date.now();
    let rankedIds: string[] | null = null;
    let normalizedMeta: ReturnType<typeof normalizeSearchQuery> | null = null;

    if (query.q && query.q.trim().length > 0) {
      normalizedMeta = normalizeSearchQuery(query.q);
      const qTrimmed = normalizedMeta.searchText || query.q.trim();

      if (query.max === undefined) {
        if (currency === Currency.BDT && normalizedMeta.extractedBudgetBdt) {
          where.basePriceBdt = {
            ...(typeof where.basePriceBdt === "object" && where.basePriceBdt ? where.basePriceBdt : {}),
            lte: normalizedMeta.extractedBudgetBdt,
          };
        } else if (currency === Currency.USD && normalizedMeta.extractedBudgetUsd) {
          where.basePriceUsd = {
            ...(typeof where.basePriceUsd === "object" && where.basePriceUsd ? where.basePriceUsd : {}),
            lte: normalizedMeta.extractedBudgetUsd,
          };
        }
      }

      try {
        const queryVec = await this.gemini.embedText768(qTrimmed);
        const rows = queryVec
          ? await this.prisma.$queryRaw<Array<{ product_id: string }>>`
              SELECT product_id
              FROM search_products_rrf(${qTrimmed}, ${formatVectorSql(queryVec)}::vector, 24, 60)
            `
          : await this.prisma.$queryRaw<Array<{ product_id: string }>>`
              SELECT product_id FROM search_products_rrf(${qTrimmed}, NULL, 24, 60)
            `;

        if (rows.length > 0) {
          rankedIds = rows.map((r) => r.product_id);
          where.id = { in: rankedIds };
        } else {
          const fallbackTokens = qTrimmed.split(/\s+/).filter((t) => t.length >= 2).slice(0, 6);
          where.OR = fallbackTokens.flatMap((tok) => [
            { titleEn: { contains: tok, mode: "insensitive" } },
            { titleBn: { contains: tok, mode: "insensitive" } },
            { descEn: { contains: tok, mode: "insensitive" } },
            { descBn: { contains: tok, mode: "insensitive" } },
            { slug: { contains: tok, mode: "insensitive" } },
            { tags: { has: tok.toLowerCase() } },
          ]);
        }
      } catch {
        where.OR = [
          { titleEn: { contains: query.q.trim(), mode: "insensitive" } },
          { titleBn: { contains: query.q.trim(), mode: "insensitive" } },
          { descEn: { contains: query.q.trim(), mode: "insensitive" } },
          { slug: { contains: query.q.trim(), mode: "insensitive" } },
        ];
      }
    }

    let orderBy: Prisma.ProductOrderByWithRelationInput[] = [
      { isFeatured: "desc" },
      { createdAt: "desc" },
    ];
    if (query.sort === "price_asc") {
      orderBy = [currency === Currency.BDT ? { basePriceBdt: "asc" } : { basePriceUsd: "asc" }];
    } else if (query.sort === "price_desc") {
      orderBy = [currency === Currency.BDT ? { basePriceBdt: "desc" } : { basePriceUsd: "desc" }];
    } else if (query.sort === "newest") {
      orderBy = [{ createdAt: "desc" }];
    }

    const products = await this.prisma.product.findMany({
      where,
      orderBy,
      include: {
        variants: { where: { isActive: true }, orderBy: { createdAt: "asc" } },
        reviews: { select: { rating: true } },
      },
    });

    const mapped = products.map((p) => {
      const reviewCount = p.reviews.length;
      const avgRating =
        reviewCount > 0
          ? Number((p.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1))
          : 0;
      const totalAvailableStock = p.variants.reduce(
        (sum, v) => sum + Math.max(0, v.stockQty - v.reservedQty),
        0,
      );

      return {
        id: p.id,
        slug: p.slug,
        titleEn: p.titleEn,
        titleBn: p.titleBn,
        descEn: p.descEn,
        descBn: p.descBn,
        category: p.category,
        basePriceUsd: Number(p.basePriceUsd),
        basePriceBdt: Number(p.basePriceBdt),
        specsJson: p.specsJson,
        hasTurntable360: p.hasTurntable360,
        galleryUrls: p.galleryUrls,
        altTextEn: p.altTextEn,
        altTextBn: p.altTextBn,
        tags: p.tags,
        isFeatured: p.isFeatured,
        avgRating,
        reviewCount,
        totalAvailableStock,
        variants: p.variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          colorName: v.colorName,
          colorHex: v.colorHex,
          finish: v.finish,
          stockQty: v.stockQty,
          availableQty: Math.max(0, v.stockQty - v.reservedQty),
          priceDeltaUsd: Number(v.priceDeltaUsd),
          priceDeltaBdt: Number(v.priceDeltaBdt),
          restockEta: v.restockEta,
          imageUrl: v.imageUrl,
        })),
      };
    });

    if (rankedIds && (!query.sort || query.sort === "featured")) {
      const rankMap = new Map(rankedIds.map((id, idx) => [id, idx]));
      mapped.sort((a, b) => (rankMap.get(a.id) ?? 999) - (rankMap.get(b.id) ?? 999));
    }

    if (normalizedMeta) {
      void this.telemetry.record({
        endpoint: "GET /products",
        locale: query.locale ?? Locale.en,
        detectedLang: normalizedMeta.detectedLang,
        queryText: normalizedMeta.original,
        toolsCalled: ["hybrid_rrf_search"],
        resultCount: mapped.length,
        totalLatencyMs: Date.now() - searchStart,
        status: AiStatus.OK,
      });
    }

    return {
      items: mapped,
      total: mapped.length,
    };
  }

  async findBySlug(slug: string, locale: "en" | "bn" = "en") {
    const product = await this.prisma.product.findUnique({
      where: { slug },
      include: {
        variants: { where: { isActive: true }, orderBy: { createdAt: "asc" } },
        reviews: {
          orderBy: { createdAt: "desc" },
          include: { user: { select: { id: true, name: true } } },
        },
      },
    });

    if (!product || !product.isActive) {
      throw new NotFoundException({
        code: "PRODUCT_NOT_FOUND",
        message: `Product '${slug}' not found.`,
      });
    }

    const reviewCount = product.reviews.length;
    const avgRating =
      reviewCount > 0
        ? Number((product.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1))
        : 0;

    const totalAvailable = product.variants.reduce(
      (sum, v) => sum + Math.max(0, v.stockQty - v.reservedQty),
      0,
    );

    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "Product",
      name: locale === "bn" ? product.titleBn : product.titleEn,
      description: locale === "bn" ? product.descBn : product.descEn,
      sku: product.variants[0]?.sku ?? product.slug,
      image: Array.isArray(product.galleryUrls) ? product.galleryUrls : [],
      brand: { "@type": "Brand", name: "KovaDesk" },
      offers: {
        "@type": "Offer",
        priceCurrency: locale === "bn" ? "BDT" : "USD",
        price: locale === "bn" ? Number(product.basePriceBdt) : Number(product.basePriceUsd),
        availability:
          totalAvailable > 0
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock",
      },
      ...(reviewCount > 0
        ? {
            aggregateRating: {
              "@type": "AggregateRating",
              ratingValue: avgRating,
              reviewCount,
            },
          }
        : {}),
    };

    return {
      id: product.id,
      slug: product.slug,
      titleEn: product.titleEn,
      titleBn: product.titleBn,
      descEn: product.descEn,
      descBn: product.descBn,
      category: product.category,
      basePriceUsd: Number(product.basePriceUsd),
      basePriceBdt: Number(product.basePriceBdt),
      specsJson: product.specsJson,
      hasTurntable360: product.hasTurntable360,
      media360Urls: product.media360Urls,
      galleryUrls: product.galleryUrls,
      altTextEn: product.altTextEn,
      altTextBn: product.altTextBn,
      tags: product.tags,
      reviewSummaryJson: product.reviewSummaryJson,
      avgRating,
      reviewCount,
      variants: product.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        colorName: v.colorName,
        colorHex: v.colorHex,
        finish: v.finish,
        stockQty: v.stockQty,
        availableQty: Math.max(0, v.stockQty - v.reservedQty),
        priceDeltaUsd: Number(v.priceDeltaUsd),
        priceDeltaBdt: Number(v.priceDeltaBdt),
        restockEta: v.restockEta,
        imageUrl: v.imageUrl,
      })),
      reviews: product.reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        title: r.title,
        comment: r.comment,
        isVerified: r.isVerified,
        authorName: r.user.name,
        createdAt: r.createdAt,
      })),
      jsonLd,
    };
  }

  async compare(rawIds: string) {
    const tokens = rawIds
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 3);

    if (tokens.length < 2) {
      throw new BadRequestException({
        code: "COMPARE_MIN_TWO",
        message: "Provide 2 to 3 comma-separated product IDs or slugs to compare.",
      });
    }

    const products = await this.prisma.product.findMany({
      where: {
        isActive: true,
        OR: [{ id: { in: tokens } }, { slug: { in: tokens } }],
      },
      include: {
        variants: { where: { isActive: true } },
        reviews: { select: { rating: true } },
      },
    });

    if (products.length < 2) {
      throw new NotFoundException({
        code: "COMPARE_NOT_FOUND",
        message: "At least 2 valid active products are required for comparison.",
      });
    }

    const specKeys = Array.from(
      new Set(
        products.flatMap((p) =>
          p.specsJson && typeof p.specsJson === "object"
            ? Object.keys(p.specsJson as Record<string, unknown>)
            : [],
        ),
      ),
    ).sort();

    return {
      products: products.map((p) => {
        const count = p.reviews.length;
        const avgRating =
          count > 0
            ? Number((p.reviews.reduce((sum, r) => sum + r.rating, 0) / count).toFixed(1))
            : 0;
        return {
          id: p.id,
          slug: p.slug,
          titleEn: p.titleEn,
          titleBn: p.titleBn,
          category: p.category,
          basePriceUsd: Number(p.basePriceUsd),
          basePriceBdt: Number(p.basePriceBdt),
          imageUrl: p.variants[0]?.imageUrl ?? null,
          avgRating,
          reviewCount: count,
          specs: (p.specsJson ?? {}) as Record<string, unknown>,
          inStock: p.variants.some((v) => v.stockQty - v.reservedQty > 0),
        };
      }),
      specMatrix: specKeys.map((key) => ({
        key,
        values: products.map((p) => {
          const specs = (p.specsJson ?? {}) as Record<string, unknown>;
          return {
            slug: p.slug,
            value: specs[key] ?? null,
          };
        }),
      })),
    };
  }

  async findSetupPresets() {
    const presets = await this.prisma.setupPreset.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
    });

    const allVariantIds = Array.from(new Set(presets.flatMap((p) => p.variantIds)));
    const variants = await this.prisma.productVariant.findMany({
      where: { id: { in: allVariantIds } },
      include: { product: true },
    });
    const variantMap = new Map(variants.map((v) => [v.id, v]));

    return presets.map((preset) => {
      const items = preset.variantIds
        .map((id) => variantMap.get(id))
        .filter((v): v is NonNullable<typeof v> => Boolean(v));

      const subtotalUsd = items.reduce(
        (sum, v) => sum + Number(v.product.basePriceUsd) + Number(v.priceDeltaUsd),
        0,
      );
      const subtotalBdt = items.reduce(
        (sum, v) => sum + Number(v.product.basePriceBdt) + Number(v.priceDeltaBdt),
        0,
      );
      const factor = 1 - preset.bundleDiscountPct / 100;
      const inStock = items.every((v) => v.stockQty - v.reservedQty > 0);

      const compatibility = this.compatibility.evaluate(
        items.map((v) => ({
          variantId: v.id,
          sku: v.sku,
          colorName: v.colorName,
          finish: v.finish,
          productId: v.product.id,
          slug: v.product.slug,
          titleEn: v.product.titleEn,
          titleBn: v.product.titleBn,
          category: v.product.category,
          specsJson: (v.product.specsJson ?? {}) as Record<string, unknown>,
        })),
      );

      return {
        id: preset.id,
        slug: preset.slug,
        titleEn: preset.titleEn,
        titleBn: preset.titleBn,
        descEn: preset.descEn,
        descBn: preset.descBn,
        heroImageUrl: preset.heroImageUrl,
        bundleDiscountPct: preset.bundleDiscountPct,
        subtotalUsd: Number(subtotalUsd.toFixed(2)),
        bundlePriceUsd: Number((subtotalUsd * factor).toFixed(2)),
        subtotalBdt: Math.round(subtotalBdt),
        bundlePriceBdt: Math.round(subtotalBdt * factor),
        inStock,
        compatibility,
        items: items.map((v) => ({
          variantId: v.id,
          sku: v.sku,
          productSlug: v.product.slug,
          titleEn: v.product.titleEn,
          titleBn: v.product.titleBn,
          colorName: v.colorName,
          priceUsd: Number(v.product.basePriceUsd) + Number(v.priceDeltaUsd),
          priceBdt: Number(v.product.basePriceBdt) + Number(v.priceDeltaBdt),
          availableQty: Math.max(0, v.stockQty - v.reservedQty),
          imageUrl: v.imageUrl,
        })),
      };
    });
  }

  async adminCreate(dto: CreateProductDto, actor: AuthenticatedUser) {
    const product = await this.prisma.product.create({
      data: {
        slug: dto.slug,
        titleEn: dto.titleEn,
        titleBn: dto.titleBn,
        descEn: dto.descEn,
        descBn: dto.descBn,
        category: dto.category,
        basePriceUsd: dto.basePriceUsd,
        basePriceBdt: dto.basePriceBdt,
        specsJson: dto.specsJson as Prisma.InputJsonValue,
        altTextEn: dto.altTextEn,
        altTextBn: dto.altTextBn,
        tags: dto.tags ?? [],
        galleryUrls: (dto.galleryUrls ?? []) as Prisma.InputJsonValue,
        isFeatured: Boolean(dto.isFeatured),
      },
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorIsDemo: actor.isDemo,
      action: "PRODUCT_CREATE",
      entityType: "PRODUCT",
      entityId: product.id,
      metadata: { slug: product.slug },
    });

    void this.queues.enqueueEmbedding(product.id);

    return product;
  }

  async adminUpdate(id: string, dto: UpdateProductDto, actor: AuthenticatedUser) {
    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        ...(dto.titleEn !== undefined ? { titleEn: dto.titleEn } : {}),
        ...(dto.titleBn !== undefined ? { titleBn: dto.titleBn } : {}),
        ...(dto.descEn !== undefined ? { descEn: dto.descEn } : {}),
        ...(dto.descBn !== undefined ? { descBn: dto.descBn } : {}),
        ...(dto.basePriceUsd !== undefined ? { basePriceUsd: dto.basePriceUsd } : {}),
        ...(dto.basePriceBdt !== undefined ? { basePriceBdt: dto.basePriceBdt } : {}),
        ...(dto.specsJson !== undefined
          ? { specsJson: dto.specsJson as Prisma.InputJsonValue }
          : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.isFeatured !== undefined ? { isFeatured: dto.isFeatured } : {}),
      },
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorIsDemo: actor.isDemo,
      action: "PRODUCT_UPDATE",
      entityType: "PRODUCT",
      entityId: updated.id,
    });

    void this.queues.enqueueEmbedding(updated.id);

    return updated;
  }

  async adminDelete(id: string, actor: AuthenticatedUser) {
    await this.prisma.product.delete({ where: { id } });

    await this.audit.log({
      actorUserId: actor.id,
      actorIsDemo: actor.isDemo,
      action: "PRODUCT_DELETE",
      entityType: "PRODUCT",
      entityId: id,
    });

    return { deleted: true, id };
  }
}
