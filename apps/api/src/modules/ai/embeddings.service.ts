import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { GeminiService } from "./gemini.service";

export function formatVectorSql(values: number[]): string {
  return `[${values.map((v) => Number(v.toFixed(6))).join(",")}]`;
}

@Injectable()
export class EmbeddingsService {
  private readonly logger = new Logger(EmbeddingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gemini: GeminiService,
  ) {}

  buildProductDocument(product: {
    slug: string;
    titleEn: string;
    titleBn: string;
    descEn: string;
    descBn: string;
    category: string;
    tags: string[];
    specsJson: unknown;
  }): string {
    return [
      product.titleEn,
      product.titleBn,
      product.category,
      product.descEn,
      product.descBn,
      product.tags.join(" "),
      JSON.stringify(product.specsJson ?? {}),
    ].join("\n");
  }

  async embedAndStoreProduct(productId: string): Promise<boolean> {
    if (!this.gemini.isConfigured()) {
      return false;
    }

    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) return false;

    const doc = this.buildProductDocument(product);
    const vector = await this.gemini.embedText768(doc);
    if (!vector) return false;

    const literal = formatVectorSql(vector);
    await this.prisma.$executeRaw`
      UPDATE "Product"
      SET "embedding" = ${literal}::vector
      WHERE "id" = ${productId}
    `;

    this.logger.log(`Updated 768-dim embedding for ${product.slug}`);
    return true;
  }

  async backfillAllProducts(): Promise<{ total: number; embedded: number; skipped: number }> {
    const products = await this.prisma.product.findMany({
      where: { isActive: true },
      select: { id: true },
    });

    let embedded = 0;
    let skipped = 0;

    for (const p of products) {
      const ok = await this.embedAndStoreProduct(p.id);
      if (ok) embedded++;
      else skipped++;
    }

    return { total: products.length, embedded, skipped };
  }
}
