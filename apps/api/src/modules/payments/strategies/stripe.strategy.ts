import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PaymentGateway } from "@prisma/client";
import Stripe from "stripe";
import type { EnvConfig } from "../../../common";
import {
  CheckoutSessionInput,
  CheckoutSessionResult,
  PaymentStrategy,
} from "../payment-strategy.interface";

@Injectable()
export class StripeStrategy implements PaymentStrategy {
  readonly gateway = PaymentGateway.STRIPE;
  private readonly logger = new Logger(StripeStrategy.name);
  private readonly stripe: Stripe | null;

  constructor(private readonly config: ConfigService<EnvConfig, true>) {
    const key = this.config.get("STRIPE_SECRET_KEY", { infer: true });
    this.stripe = key ? new Stripe(key) : null;
  }

  async createCheckoutSession(input: CheckoutSessionInput): Promise<CheckoutSessionResult> {
    const frontendUrl = this.config.get("FRONTEND_URL", { infer: true });

    if (!this.stripe) {
      const paymentRef = `cs_sandbox_${input.orderNumber}`;
      this.logger.warn(
        `STRIPE_SECRET_KEY unset — returning sandbox checkout URL for ${input.orderNumber}`,
      );
      return {
        gateway: this.gateway,
        paymentRef,
        checkoutUrl: `${frontendUrl}/en/checkout/result?status=sandbox_ready&gateway=stripe&order=${encodeURIComponent(input.orderNumber)}`,
        sandboxSimulated: true,
      };
    }

    const session = await this.stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: input.customerEmail,
      client_reference_id: input.orderId,
      metadata: {
        orderId: input.orderId,
        orderNumber: input.orderNumber,
      },
      line_items: [
        {
          price_data: {
            currency: "usd",
            unit_amount: Math.round(input.totalAmount * 100),
            product_data: {
              name: `KovaDesk Order ${input.orderNumber}`,
              description: input.items.map((i) => `${i.quantity}x ${i.title}`).join(", "),
            },
          },
          quantity: 1,
        },
      ],
      success_url: `${frontendUrl}/en/checkout/result?status=success&gateway=stripe&order=${encodeURIComponent(input.orderNumber)}`,
      cancel_url: `${frontendUrl}/en/checkout/result?status=cancelled&gateway=stripe&order=${encodeURIComponent(input.orderNumber)}`,
    });

    if (!session.url) {
      throw new BadRequestException({
        code: "STRIPE_SESSION_ERROR",
        message: "Stripe did not return a checkout session URL.",
      });
    }

    return {
      gateway: this.gateway,
      checkoutUrl: session.url,
      paymentRef: session.id,
    };
  }

  verifyWebhookEvent(rawBody: Buffer, signatureHeader?: string): Stripe.Event {
    const webhookSecret = this.config.get("STRIPE_WEBHOOK_SECRET", { infer: true });
    if (!this.stripe || !webhookSecret) {
      throw new BadRequestException({
        code: "STRIPE_WEBHOOK_UNCONFIGURED",
        message: "Stripe webhook secret is not configured.",
      });
    }
    if (!signatureHeader) {
      throw new BadRequestException({
        code: "MISSING_STRIPE_SIGNATURE",
        message: "Missing stripe-signature header.",
      });
    }
    try {
      return this.stripe.webhooks.constructEvent(rawBody, signatureHeader, webhookSecret);
    } catch (err) {
      throw new BadRequestException({
        code: "INVALID_STRIPE_SIGNATURE",
        message: `Stripe signature verification failed: ${
          err instanceof Error ? err.message : "unknown error"
        }`,
      });
    }
  }
}
