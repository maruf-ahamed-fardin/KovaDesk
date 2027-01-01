import { randomUUID } from "crypto";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Coupon, CouponType } from "@prisma/client";
import { CompatibilityService } from "../compatibility/compatibility.service";
import type { EvaluatedVariantInput } from "../compatibility/compatibility.types";
import { PrismaService } from "../prisma/prisma.service";

export interface CartActor {
  userId?: string;
  guestToken?: string;
}

@Injectable()
export class CartService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly compatibility: CompatibilityService,
  ) {}

  async getCart(actor: CartActor) {
    const cart = await this.findOrCreateCart(actor, false);
    if (!cart) {
      return this.emptyCartSummary(actor.guestToken ?? randomUUID());
    }
    return this.buildCartSummary(cart.id, cart.guestToken ?? actor.guestToken);
  }

  async addItem(actor: CartActor, variantId: string, quantity: number) {
    const variant = await this.prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: true },
    });
    if (!variant || !variant.isActive || !variant.product.isActive) {
      throw new NotFoundException({ code: "VARIANT_NOT_FOUND", message: "Product variant not found." });
    }

    const available = Math.max(0, variant.stockQty - variant.reservedQty);
    const cart = await this.findOrCreateCart(actor, true);
    if (!cart) {
      throw new BadRequestException({ code: "CART_INIT_FAILED", message: "Unable to initialize cart." });
    }

    const existing = await this.prisma.cartItem.findUnique({
      where: { cartId_variantId: { cartId: cart.id, variantId } },
    });
    const nextQty = (existing?.quantity ?? 0) + quantity;
    if (nextQty > available) {
      throw new ConflictException({
        code: "INSUFFICIENT_STOCK",
        message: `Only ${available} unit(s) currently available for ${variant.sku}.`,
      });
    }

    if (existing) {
      await this.prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: nextQty },
      });
    } else {
      await this.prisma.cartItem.create({
        data: { cartId: cart.id, variantId, quantity },
      });
    }

    return this.buildCartSummary(cart.id, cart.guestToken ?? actor.guestToken);
  }

  async updateItem(actor: CartActor, itemId: string, quantity: number) {
    const cart = await this.findOrCreateCart(actor, false);
    if (!cart) {
      throw new NotFoundException({ code: "CART_NOT_FOUND", message: "Cart not found." });
    }

    const item = await this.prisma.cartItem.findFirst({
      where: { id: itemId, cartId: cart.id },
      include: { variant: true },
    });
    if (!item) {
      throw new NotFoundException({ code: "CART_ITEM_NOT_FOUND", message: "Cart item not found." });
    }

    if (quantity <= 0) {
      await this.prisma.cartItem.delete({ where: { id: item.id } });
    } else {
      const available = Math.max(0, item.variant.stockQty - item.variant.reservedQty);
      if (quantity > available) {
        throw new ConflictException({
          code: "INSUFFICIENT_STOCK",
          message: `Only ${available} unit(s) available for ${item.variant.sku}.`,
        });
      }
      await this.prisma.cartItem.update({
        where: { id: item.id },
        data: { quantity },
      });
    }

    return this.buildCartSummary(cart.id, cart.guestToken ?? actor.guestToken);
  }

  async removeItem(actor: CartActor, itemId: string) {
    const cart = await this.findOrCreateCart(actor, false);
    if (!cart) {
      throw new NotFoundException({ code: "CART_NOT_FOUND", message: "Cart not found." });
    }

    await this.prisma.cartItem.deleteMany({
      where: { id: itemId, cartId: cart.id },
    });

    return this.buildCartSummary(cart.id, cart.guestToken ?? actor.guestToken);
  }

  async applyCoupon(actor: CartActor, rawCode: string) {
    const code = rawCode.trim().toUpperCase();
    const cart = await this.findOrCreateCart(actor, false);
    if (!cart) {
      throw new BadRequestException({ code: "EMPTY_CART", message: "Add items before applying a coupon." });
    }

    const summary = await this.buildCartSummary(cart.id, cart.guestToken ?? actor.guestToken);
    if (summary.items.length === 0) {
      throw new BadRequestException({ code: "EMPTY_CART", message: "Add items before applying a coupon." });
    }

    const coupon = await this.validateCouponOrThrow(code, summary.subtotalUsd, summary.subtotalBdt);

    await this.prisma.cart.update({
      where: { id: cart.id },
      data: { couponCode: coupon.code },
    });

    return this.buildCartSummary(cart.id, cart.guestToken ?? actor.guestToken);
  }

  async removeCoupon(actor: CartActor) {
    const cart = await this.findOrCreateCart(actor, false);
    if (!cart) {
      return this.emptyCartSummary(actor.guestToken ?? randomUUID());
    }
    await this.prisma.cart.update({
      where: { id: cart.id },
      data: { couponCode: null },
    });
    return this.buildCartSummary(cart.id, cart.guestToken ?? actor.guestToken);
  }

  async getCartCompatibility(actor: CartActor) {
    const summary = await this.getCart(actor);
    return summary.compatibility;
  }

  async evaluateVariants(variantIds: string[]) {
    const variants = await this.prisma.productVariant.findMany({
      where: { id: { in: variantIds }, isActive: true },
      include: { product: true },
    });

    const inputs: EvaluatedVariantInput[] = variants.map((v) => ({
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
    }));

    const compatibility = this.compatibility.evaluate(inputs);
    const subtotalUsd = variants.reduce(
      (sum, v) => sum + Number(v.product.basePriceUsd) + Number(v.priceDeltaUsd),
      0,
    );
    const subtotalBdt = variants.reduce(
      (sum, v) => sum + Number(v.product.basePriceBdt) + Number(v.priceDeltaBdt),
      0,
    );
    const factor = 1 - compatibility.bundleDiscountPct / 100;

    return {
      compatibility,
      pricing: {
        subtotalUsd: Number(subtotalUsd.toFixed(2)),
        finalUsd: Number((subtotalUsd * factor).toFixed(2)),
        subtotalBdt: Math.round(subtotalBdt),
        finalBdt: Math.round(subtotalBdt * factor),
      },
    };
  }

  async addPresetBundle(actor: CartActor, presetSlug: string) {
    const preset = await this.prisma.setupPreset.findUnique({
      where: { slug: presetSlug },
    });
    if (!preset || !preset.isActive) {
      throw new NotFoundException({
        code: "PRESET_NOT_FOUND",
        message: `Setup preset '${presetSlug}' not found.`,
      });
    }

    const variants = await this.prisma.productVariant.findMany({
      where: { id: { in: preset.variantIds }, isActive: true },
    });

    for (const v of variants) {
      const available = Math.max(0, v.stockQty - v.reservedQty);
      if (available < 1) {
        throw new ConflictException({
          code: "BUNDLE_OUT_OF_STOCK",
          message: `Variant ${v.sku} in this bundle is currently out of stock.`,
        });
      }
    }

    const cart = await this.findOrCreateCart(actor, true);
    if (!cart) {
      throw new BadRequestException({ code: "CART_INIT_FAILED", message: "Unable to initialize cart." });
    }

    for (const v of variants) {
      const existing = await this.prisma.cartItem.findUnique({
        where: { cartId_variantId: { cartId: cart.id, variantId: v.id } },
      });
      if (!existing) {
        await this.prisma.cartItem.create({
          data: { cartId: cart.id, variantId: v.id, quantity: 1 },
        });
      }
    }

    return this.buildCartSummary(cart.id, cart.guestToken ?? actor.guestToken);
  }

  async validateCouponOrThrow(
    code: string,
    subtotalUsd: number,
    subtotalBdt: number,
  ): Promise<Coupon> {
    const coupon = await this.prisma.coupon.findUnique({
      where: { code: code.trim().toUpperCase() },
    });
    if (!coupon || !coupon.isActive) {
      throw new BadRequestException({
        code: "INVALID_COUPON",
        message: `Coupon '${code}' is invalid or inactive.`,
      });
    }
    if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException({
        code: "COUPON_EXPIRED",
        message: `Coupon '${coupon.code}' has expired.`,
      });
    }
    if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
      throw new BadRequestException({
        code: "COUPON_LIMIT_REACHED",
        message: `Coupon '${coupon.code}' has reached its maximum usage limit.`,
      });
    }
    if (coupon.minSpendUsd !== null && subtotalUsd < Number(coupon.minSpendUsd)) {
      throw new BadRequestException({
        code: "COUPON_MIN_SPEND",
        message: `Coupon '${coupon.code}' requires a minimum spend of $${Number(coupon.minSpendUsd)}.`,
      });
    }
    if (
      coupon.minSpendUsd === null &&
      coupon.minSpendBdt !== null &&
      subtotalBdt < Number(coupon.minSpendBdt)
    ) {
      throw new BadRequestException({
        code: "COUPON_MIN_SPEND",
        message: `Coupon '${coupon.code}' requires a minimum spend of ৳${Number(coupon.minSpendBdt)}.`,
      });
    }
    return coupon;
  }

  computeCouponDiscount(
    coupon: Coupon | null,
    baseUsd: number,
    baseBdt: number,
  ): { discountUsd: number; discountBdt: number } {
    if (!coupon) return { discountUsd: 0, discountBdt: 0 };
    const value = Number(coupon.value);
    if (coupon.discountType === CouponType.PERCENT) {
      return {
        discountUsd: Number(((baseUsd * value) / 100).toFixed(2)),
        discountBdt: Math.round((baseBdt * value) / 100),
      };
    }
    if (coupon.discountType === CouponType.FIXED_USD) {
      return {
        discountUsd: Math.min(baseUsd, value),
        discountBdt: Math.min(baseBdt, Math.round(value * 120)),
      };
    }
    return {
      discountUsd: Math.min(baseUsd, Number((value / 120).toFixed(2))),
      discountBdt: Math.min(baseBdt, value),
    };
  }

  private async findOrCreateCart(actor: CartActor, createIfMissing: boolean) {
    if (actor.userId) {
      const existing = await this.prisma.cart.findUnique({ where: { userId: actor.userId } });
      if (existing || !createIfMissing) return existing;
      return this.prisma.cart.create({ data: { userId: actor.userId } });
    }

    const token = actor.guestToken || (createIfMissing ? randomUUID() : undefined);
    if (!token) return null;

    const existing = await this.prisma.cart.findUnique({ where: { guestToken: token } });
    if (existing || !createIfMissing) return existing;
    return this.prisma.cart.create({ data: { guestToken: token } });
  }

  private async buildCartSummary(cartId: string, guestToken?: string | null) {
    const cart = await this.prisma.cart.findUnique({
      where: { id: cartId },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
          include: {
            variant: { include: { product: true } },
          },
        },
      },
    });

    if (!cart) {
      return this.emptyCartSummary(guestToken ?? randomUUID());
    }

    const items = cart.items.map((item) => {
      const unitUsd = Number(item.variant.product.basePriceUsd) + Number(item.variant.priceDeltaUsd);
      const unitBdt = Number(item.variant.product.basePriceBdt) + Number(item.variant.priceDeltaBdt);
      const availableQty = Math.max(0, item.variant.stockQty - item.variant.reservedQty);

      return {
        id: item.id,
        variantId: item.variantId,
        productId: item.variant.productId,
        slug: item.variant.product.slug,
        sku: item.variant.sku,
        titleEn: item.variant.product.titleEn,
        titleBn: item.variant.product.titleBn,
        category: item.variant.product.category,
        colorName: item.variant.colorName,
        finish: item.variant.finish,
        imageUrl: item.variant.imageUrl,
        quantity: item.quantity,
        availableQty,
        unitUsd: Number(unitUsd.toFixed(2)),
        unitBdt: Math.round(unitBdt),
        lineUsd: Number((unitUsd * item.quantity).toFixed(2)),
        lineBdt: Math.round(unitBdt * item.quantity),
      };
    });

    const subtotalUsd = Number(items.reduce((s, i) => s + i.lineUsd, 0).toFixed(2));
    const subtotalBdt = Math.round(items.reduce((s, i) => s + i.lineBdt, 0));

    const compatibility = this.compatibility.evaluate(
      cart.items.map((item) => ({
        variantId: item.variantId,
        sku: item.variant.sku,
        colorName: item.variant.colorName,
        finish: item.variant.finish,
        productId: item.variant.product.id,
        slug: item.variant.product.slug,
        titleEn: item.variant.product.titleEn,
        titleBn: item.variant.product.titleBn,
        category: item.variant.product.category,
        specsJson: (item.variant.product.specsJson ?? {}) as Record<string, unknown>,
      })),
    );

    const bundleDiscountUsd = compatibility.bundleEligible
      ? Number(((subtotalUsd * compatibility.bundleDiscountPct) / 100).toFixed(2))
      : 0;
    const bundleDiscountBdt = compatibility.bundleEligible
      ? Math.round((subtotalBdt * compatibility.bundleDiscountPct) / 100)
      : 0;

    let activeCoupon: Coupon | null = null;
    if (cart.couponCode) {
      try {
        activeCoupon = await this.validateCouponOrThrow(cart.couponCode, subtotalUsd, subtotalBdt);
      } catch {
        activeCoupon = null;
      }
    }

    const afterBundleUsd = Math.max(0, subtotalUsd - bundleDiscountUsd);
    const afterBundleBdt = Math.max(0, subtotalBdt - bundleDiscountBdt);
    const { discountUsd: couponDiscountUsd, discountBdt: couponDiscountBdt } =
      this.computeCouponDiscount(activeCoupon, afterBundleUsd, afterBundleBdt);

    const totalUsd = Number(Math.max(0, afterBundleUsd - couponDiscountUsd).toFixed(2));
    const totalBdt = Math.round(Math.max(0, afterBundleBdt - couponDiscountBdt));

    return {
      cartId: cart.id,
      guestToken: cart.guestToken ?? guestToken ?? null,
      itemCount: items.reduce((s, i) => s + i.quantity, 0),
      items,
      couponCode: activeCoupon?.code ?? null,
      subtotalUsd,
      subtotalBdt,
      bundleDiscountUsd,
      bundleDiscountBdt,
      couponDiscountUsd,
      couponDiscountBdt,
      totalUsd,
      totalBdt,
      freeShippingThresholdUsd: 150,
      freeShippingThresholdBdt: 15000,
      compatibility,
    };
  }

  private emptyCartSummary(guestToken: string) {
    return {
      cartId: null,
      guestToken,
      itemCount: 0,
      items: [],
      couponCode: null,
      subtotalUsd: 0,
      subtotalBdt: 0,
      bundleDiscountUsd: 0,
      bundleDiscountBdt: 0,
      couponDiscountUsd: 0,
      couponDiscountBdt: 0,
      totalUsd: 0,
      totalBdt: 0,
      freeShippingThresholdUsd: 150,
      freeShippingThresholdBdt: 15000,
      compatibility: this.compatibility.evaluate([]),
    };
  }
}
