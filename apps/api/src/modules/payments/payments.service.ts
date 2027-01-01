import { createHash } from "node:crypto";
import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { Currency, PaymentGateway, Prisma, WebhookStatus } from "@prisma/client";
import type Stripe from "stripe";
import { CartActor } from "../cart/cart.service";
import { CreateCheckoutDto } from "../orders/dto/orders.dto";
import { OrdersService } from "../orders/orders.service";
import { PrismaService } from "../prisma/prisma.service";
import { CheckoutSessionResult } from "./payment-strategy.interface";
import { SslCommerzStrategy } from "./strategies/sslcommerz.strategy";
import { StripeStrategy } from "./strategies/stripe.strategy";

export interface WebhookProcessResult {
  received: true;
  idempotentDuplicate?: boolean;
  status: WebhookStatus;
  orderNumber?: string;
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
    private readonly stripeStrategy: StripeStrategy,
    private readonly sslCommerzStrategy: SslCommerzStrategy,
  ) {}

  async checkoutStripe(
    actor: CartActor,
    dto: CreateCheckoutDto,
  ): Promise<CheckoutSessionResult & { orderNumber: string; orderId: string }> {
    const { order } = await this.orders.createPendingOrderFromCart(
      actor,
      dto,
      PaymentGateway.STRIPE,
      Currency.USD,
    );

    const ship = (order.shippingJson ?? {}) as Record<string, unknown>;
    const session = await this.stripeStrategy.createCheckoutSession({
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerEmail: order.customerEmail,
      currency: Currency.USD,
      totalAmount: Number(order.totalAmount),
      shippingName: String(ship.recipientName ?? order.customerEmail),
      shippingPhone: String(ship.phone ?? ""),
      shippingAddress: String(ship.line1 ?? ""),
      shippingCity: String(ship.city ?? ""),
      items: order.items.map((i) => ({
        title: i.titleSnapshotEn,
        unitPrice: Number(i.unitPrice),
        quantity: i.quantity,
      })),
    });

    await this.orders.attachPaymentRef(order.id, session.paymentRef);

    return {
      ...session,
      orderId: order.id,
      orderNumber: order.orderNumber,
    };
  }

  async checkoutSslCommerz(
    actor: CartActor,
    dto: CreateCheckoutDto,
  ): Promise<CheckoutSessionResult & { orderNumber: string; orderId: string }> {
    const { order } = await this.orders.createPendingOrderFromCart(
      actor,
      dto,
      PaymentGateway.SSLCOMMERZ,
      Currency.BDT,
    );

    const ship = (order.shippingJson ?? {}) as Record<string, unknown>;
    const session = await this.sslCommerzStrategy.createCheckoutSession({
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerEmail: order.customerEmail,
      currency: Currency.BDT,
      totalAmount: Number(order.totalAmount),
      shippingName: String(ship.recipientName ?? order.customerEmail),
      shippingPhone: String(ship.phone ?? "+8801700000000"),
      shippingAddress: String(ship.line1 ?? "Dhaka"),
      shippingCity: String(ship.city ?? "Dhaka"),
      items: order.items.map((i) => ({
        title: i.titleSnapshotEn,
        unitPrice: Number(i.unitPrice),
        quantity: i.quantity,
      })),
    });

    await this.orders.attachPaymentRef(order.id, session.paymentRef);

    return {
      ...session,
      orderId: order.id,
      orderNumber: order.orderNumber,
    };
  }

  async handleStripeWebhook(rawBody: Buffer, signature?: string): Promise<WebhookProcessResult> {
    const event = this.stripeStrategy.verifyWebhookEvent(rawBody, signature);
    return this.processVerifiedStripeEvent(event, rawBody);
  }

  async processVerifiedStripeEvent(
    event: Pick<Stripe.Event, "id" | "type" | "data">,
    rawBody: Buffer,
  ): Promise<WebhookProcessResult> {
    const payloadHash = createHash("sha256").update(rawBody).digest("hex");

    const claimed = await this.claimWebhookEvent(
      PaymentGateway.STRIPE,
      event.id,
      event.type,
      payloadHash,
    );
    if (!claimed) {
      this.logger.log(`Ignoring duplicate Stripe webhook event ${event.id}`);
      return { received: true, idempotentDuplicate: true, status: WebhookStatus.IGNORED };
    }

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as {
        id: string;
        metadata?: { orderId?: string; orderNumber?: string };
        client_reference_id?: string | null;
      };
      const orderId = session.metadata?.orderId || session.client_reference_id;
      if (orderId) {
        const order = await this.orders.markOrderPaid(
          orderId,
          session.id,
          `Payment confirmed via Stripe webhook (${event.id})`,
        );
        return {
          received: true,
          status: WebhookStatus.PROCESSED,
          orderNumber: order.orderNumber,
        };
      }
    } else if (event.type === "checkout.session.expired") {
      const session = event.data.object as {
        metadata?: { orderId?: string };
        client_reference_id?: string | null;
      };
      const orderId = session.metadata?.orderId || session.client_reference_id;
      if (orderId) {
        await this.orders.markOrderCancelledOrFailed(
          orderId,
          `Stripe checkout session expired (${event.id})`,
        );
      }
    }

    return { received: true, status: WebhookStatus.PROCESSED };
  }

  async handleSslCommerzIpn(payload: Record<string, string>): Promise<WebhookProcessResult> {
    const valId = payload.val_id?.trim();
    const tranId = payload.tran_id?.trim();

    if (!valId || !tranId) {
      throw new BadRequestException({
        code: "INVALID_SSLCOMMERZ_IPN",
        message: "Missing val_id or tran_id in SSLCommerz callback.",
      });
    }

    // Server-to-server validation via SSLCommerz Validation API
    const verified = await this.sslCommerzStrategy.validateTransaction(valId);
    if (!verified.valid || verified.tranId !== tranId) {
      throw new BadRequestException({
        code: "SSLCOMMERZ_VALIDATION_FAILED",
        message: `SSLCommerz server validation failed (status: ${verified.status}).`,
      });
    }

    const payloadHash = createHash("sha256")
      .update(JSON.stringify(payload))
      .digest("hex");

    const claimed = await this.claimWebhookEvent(
      PaymentGateway.SSLCOMMERZ,
      valId,
      `IPN_${verified.status}`,
      payloadHash,
    );
    if (!claimed) {
      this.logger.log(`Ignoring duplicate SSLCommerz webhook val_id=${valId}`);
      return { received: true, idempotentDuplicate: true, status: WebhookStatus.IGNORED };
    }

    const order = await this.prisma.order.findUnique({ where: { orderNumber: tranId } });
    if (!order) {
      throw new BadRequestException({
        code: "ORDER_NOT_FOUND",
        message: `No order found for tran_id '${tranId}'.`,
      });
    }

    const expectedTotal = Math.round(Number(order.totalAmount));
    if (Math.abs(Math.round(verified.amount) - expectedTotal) > 1) {
      throw new BadRequestException({
        code: "AMOUNT_MISMATCH",
        message: `Validated amount ${verified.amount} does not match order total ${expectedTotal}.`,
      });
    }

    const paid = await this.orders.markOrderPaid(
      order.id,
      valId,
      `Payment verified server-side via SSLCommerz Validation API (val_id: ${valId})`,
    );

    return {
      received: true,
      status: WebhookStatus.PROCESSED,
      orderNumber: paid.orderNumber,
    };
  }

  private async claimWebhookEvent(
    gateway: PaymentGateway,
    externalEventId: string,
    eventType: string,
    payloadHash: string,
  ): Promise<boolean> {
    try {
      await this.prisma.webhookEvent.create({
        data: {
          gateway,
          externalEventId,
          eventType,
          payloadHash,
          status: WebhookStatus.PROCESSED,
        },
      });
      return true;
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      ) {
        return false;
      }
      throw err;
    }
  }
}
