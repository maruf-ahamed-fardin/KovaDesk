import { randomBytes } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Currency, OrderStatus, PaymentGateway, Prisma } from "@prisma/client";
import type { AuthenticatedUser, EnvConfig } from "../../common";
import { InvoicePdfService } from "../../queues/invoice-pdf.service";
import { QueuesService } from "../../queues/queues.module";
import { AuditService } from "../audit/audit.module";
import { CartActor, CartService } from "../cart/cart.service";
import { PrismaService } from "../prisma/prisma.service";
import { CreateCheckoutDto, UpdateOrderStatusDto } from "./dto/orders.dto";

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cart: CartService,
    private readonly config: ConfigService<EnvConfig, true>,
    private readonly queues: QueuesService,
    private readonly invoicePdf: InvoicePdfService,
    private readonly audit: AuditService,
  ) {}

  async createPendingOrderFromCart(
    actor: CartActor,
    dto: CreateCheckoutDto,
    gateway: PaymentGateway,
    currency: Currency,
  ) {
    const summary = await this.cart.getCart(actor);
    if (!summary.cartId || summary.items.length === 0) {
      throw new BadRequestException({
        code: "EMPTY_CART",
        message: "Your cart is empty. Add items before checking out.",
      });
    }

    let shippingJson: Record<string, unknown> | null = null;
    if (dto.addressId && actor.userId) {
      const saved = await this.prisma.address.findFirst({
        where: { id: dto.addressId, userId: actor.userId },
      });
      if (!saved) {
        throw new NotFoundException({
          code: "ADDRESS_NOT_FOUND",
          message: "Selected shipping address not found.",
        });
      }
      shippingJson = {
        recipientName: saved.recipientName,
        phone: saved.phone,
        line1: saved.line1,
        line2: saved.line2,
        city: saved.city,
        postalCode: saved.postalCode,
        country: saved.country,
      };
    } else if (dto.shippingAddress) {
      shippingJson = { ...dto.shippingAddress, country: dto.shippingAddress.country ?? "BD" };
    }

    if (!shippingJson) {
      throw new BadRequestException({
        code: "SHIPPING_REQUIRED",
        message: "Provide either a saved addressId or shippingAddress.",
      });
    }

    let customerEmail = dto.customerEmail?.trim().toLowerCase();
    if (!customerEmail && actor.userId) {
      const user = await this.prisma.user.findUnique({
        where: { id: actor.userId },
        select: { email: true },
      });
      customerEmail = user?.email;
    }
    if (!customerEmail) {
      throw new BadRequestException({
        code: "EMAIL_REQUIRED",
        message: "Customer email is required for order confirmation and invoice delivery.",
      });
    }

    const exchangeRate = this.config.get("EXCHANGE_RATE_USD_TO_BDT", { infer: true });
    const isBdt = currency === Currency.BDT;

    const subtotalAmount = isBdt ? summary.subtotalBdt : summary.subtotalUsd;
    const bundleDiscountAmt = isBdt ? summary.bundleDiscountBdt : summary.bundleDiscountUsd;
    const discountAmount = isBdt ? summary.couponDiscountBdt : summary.couponDiscountUsd;
    const freeThreshold = isBdt
      ? summary.freeShippingThresholdBdt
      : summary.freeShippingThresholdUsd;
    const shippingAmount = subtotalAmount >= freeThreshold ? 0 : isBdt ? 250 : 12;
    const totalAmount = Number(
      Math.max(0, subtotalAmount - bundleDiscountAmt - discountAmount + shippingAmount).toFixed(2),
    );

    const orderNumber = `KVD-${new Date().getFullYear()}-${randomBytes(3).toString("hex").toUpperCase()}`;
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    const order = await this.prisma.$transaction(async (tx) => {
      // Conditional atomic stock reservation for every line item (prevents race overselling)
      for (const item of summary.items) {
        const updatedRows = await tx.$executeRaw`
          UPDATE "ProductVariant"
          SET "reservedQty" = "reservedQty" + ${item.quantity}
          WHERE "id" = ${item.variantId}
            AND ("stockQty" - "reservedQty") >= ${item.quantity}
        `;
        if (Number(updatedRows) !== 1) {
          throw new ConflictException({
            code: "INSUFFICIENT_STOCK",
            message: `Insufficient stock to reserve ${item.quantity}x ${item.sku}.`,
          });
        }
      }

      return tx.order.create({
        data: {
          orderNumber,
          userId: actor.userId ?? null,
          customerEmail,
          status: OrderStatus.PENDING,
          gateway,
          currency,
          exchangeRate,
          subtotalAmount,
          bundleDiscountAmt,
          discountAmount,
          shippingAmount,
          totalAmount,
          couponCodeSnapshot: summary.couponCode,
          giftNote: dto.giftNote?.trim() || null,
          shippingJson: shippingJson as Prisma.InputJsonValue,
          expiresAt,
          items: {
            create: summary.items.map((item) => ({
              variantId: item.variantId,
              skuSnapshot: item.sku,
              titleSnapshotEn: item.titleEn,
              titleSnapshotBn: item.titleBn,
              colorSnapshot: item.colorName,
              finishSnapshot: item.finish,
              unitPrice: isBdt ? item.unitBdt : item.unitUsd,
              quantity: item.quantity,
              lineTotal: isBdt ? item.lineBdt : item.lineUsd,
            })),
          },
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: OrderStatus.PENDING,
              note: `Order created via ${gateway}; inventory reserved for 30 minutes.`,
            },
          },
        },
        include: { items: true, statusHistory: true },
      });
    });

    return { order, cartId: summary.cartId };
  }

  async attachPaymentRef(orderId: string, paymentRef: string) {
    return this.prisma.order.update({
      where: { id: orderId },
      data: { paymentRef },
    });
  }

  async markOrderPaid(orderId: string, paymentRef: string, note: string) {
    const paidOrder = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!order) {
        throw new NotFoundException({ code: "ORDER_NOT_FOUND", message: "Order not found." });
      }
      if (order.status === OrderStatus.PAID) {
        return order;
      }

      // Atomically commit reserved stock into permanent deduction
      for (const item of order.items) {
        await tx.$executeRaw`
          UPDATE "ProductVariant"
          SET "stockQty" = GREATEST(0, "stockQty" - ${item.quantity}),
              "reservedQty" = GREATEST(0, "reservedQty" - ${item.quantity})
          WHERE "id" = ${item.variantId}
        `;
      }

      if (order.couponCodeSnapshot) {
        await tx.coupon.updateMany({
          where: { code: order.couponCodeSnapshot },
          data: { usedCount: { increment: 1 } },
        });
      }

      const updated = await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.PAID,
          paymentRef,
          paidAt: new Date(),
          expiresAt: null,
        },
        include: { items: true },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: OrderStatus.PAID,
          note,
        },
      });

      if (order.userId) {
        await tx.cartItem.deleteMany({
          where: { cart: { userId: order.userId } },
        });
        await tx.cart.updateMany({
          where: { userId: order.userId },
          data: { couponCode: null },
        });
      }

      return updated;
    });

    await this.queues.enqueueInvoicePdf(paidOrder.id);
    return paidOrder;
  }

  async markOrderCancelledOrFailed(orderId: string, note: string) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!order || order.status !== OrderStatus.PENDING) {
        return order;
      }

      for (const item of order.items) {
        await tx.$executeRaw`
          UPDATE "ProductVariant"
          SET "reservedQty" = GREATEST(0, "reservedQty" - ${item.quantity})
          WHERE "id" = ${item.variantId}
        `;
      }

      const updated = await tx.order.update({
        where: { id: order.id },
        data: { status: OrderStatus.CANCELLED, expiresAt: null },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: OrderStatus.PENDING,
          toStatus: OrderStatus.CANCELLED,
          note,
        },
      });

      return updated;
    });
  }

  async listForUser(userId: string) {
    return this.prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: "asc" } },
      },
    });
  }

  async getByOrderNumber(orderNumber: string, user: AuthenticatedUser) {
    const order = await this.prisma.order.findUnique({
      where: { orderNumber },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: "asc" } },
      },
    });
    if (!order) {
      throw new NotFoundException({ code: "ORDER_NOT_FOUND", message: "Order not found." });
    }
    if (user.role !== "ADMIN" && order.userId !== user.id && order.customerEmail !== user.email) {
      throw new ForbiddenException({ code: "FORBIDDEN_ORDER", message: "Access denied." });
    }
    return order;
  }

  async publicLookup(orderNumber: string, email: string) {
    const order = await this.prisma.order.findFirst({
      where: {
        orderNumber: orderNumber.trim().toUpperCase(),
        customerEmail: email.trim().toLowerCase(),
      },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: "asc" } },
      },
    });
    if (!order) {
      throw new NotFoundException({
        code: "ORDER_LOOKUP_NOT_FOUND",
        message: "No order matched that order number and email address.",
      });
    }
    return order;
  }

  async generateInvoicePdfStreamData(
    orderNumber: string,
    actor?: AuthenticatedUser,
    email?: string,
  ): Promise<{ filename: string; buffer: Buffer }> {
    const order = await this.prisma.order.findUnique({
      where: { orderNumber },
      include: { items: true },
    });
    if (!order) {
      throw new NotFoundException({ code: "ORDER_NOT_FOUND", message: "Order not found." });
    }

    const authorizedByUser =
      actor &&
      (actor.role === "ADMIN" || order.userId === actor.id || order.customerEmail === actor.email);
    const authorizedByEmail = email && order.customerEmail === email.trim().toLowerCase();

    if (!authorizedByUser && !authorizedByEmail) {
      throw new ForbiddenException({
        code: "FORBIDDEN_INVOICE",
        message: "Sign in or provide the matching order email to download this invoice.",
      });
    }

    const buffer = await this.invoicePdf.generateBuffer({
      orderNumber: order.orderNumber,
      createdAt: order.createdAt,
      paidAt: order.paidAt,
      status: order.status,
      gateway: order.gateway,
      currency: order.currency,
      exchangeRate: Number(order.exchangeRate),
      customerEmail: order.customerEmail,
      subtotalAmount: Number(order.subtotalAmount),
      bundleDiscountAmt: Number(order.bundleDiscountAmt),
      discountAmount: Number(order.discountAmount),
      shippingAmount: Number(order.shippingAmount),
      totalAmount: Number(order.totalAmount),
      couponCodeSnapshot: order.couponCodeSnapshot,
      giftNote: order.giftNote,
      shippingJson: (order.shippingJson ?? {}) as Record<string, unknown>,
      items: order.items.map((item) => ({
        skuSnapshot: item.skuSnapshot,
        titleSnapshotEn: item.titleSnapshotEn,
        titleSnapshotBn: item.titleSnapshotBn,
        colorSnapshot: item.colorSnapshot,
        finishSnapshot: item.finishSnapshot,
        unitPrice: Number(item.unitPrice),
        quantity: item.quantity,
        lineTotal: Number(item.lineTotal),
      })),
    });

    return { filename: `KovaDesk-${order.orderNumber}.pdf`, buffer };
  }

  async adminUpdateStatus(id: string, dto: UpdateOrderStatusDto, actor: AuthenticatedUser) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) {
      throw new NotFoundException({ code: "ORDER_NOT_FOUND", message: "Order not found." });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.order.update({
        where: { id },
        data: { status: dto.status },
        include: { statusHistory: { orderBy: { createdAt: "asc" } } },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: id,
          fromStatus: order.status,
          toStatus: dto.status,
          note: dto.note ?? `Status updated to ${dto.status}`,
          changedByUserId: actor.id,
        },
      });

      return next;
    });

    await this.audit.log({
      actorUserId: actor.id,
      actorIsDemo: actor.isDemo,
      action: "ORDER_STATUS_UPDATE",
      entityType: "ORDER",
      entityId: id,
      metadata: { from: order.status, to: dto.status },
    });

    return updated;
  }
}
