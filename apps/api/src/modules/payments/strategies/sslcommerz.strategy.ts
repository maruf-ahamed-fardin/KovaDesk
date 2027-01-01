import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PaymentGateway } from "@prisma/client";
import type { EnvConfig } from "../../../common";
import {
  CheckoutSessionInput,
  CheckoutSessionResult,
  PaymentStrategy,
} from "../payment-strategy.interface";

export interface SslcValidationResult {
  valid: boolean;
  status: string;
  tranId: string;
  valId: string;
  amount: number;
  currency: string;
  raw?: Record<string, unknown>;
}

@Injectable()
export class SslCommerzStrategy implements PaymentStrategy {
  readonly gateway = PaymentGateway.SSLCOMMERZ;
  private readonly logger = new Logger(SslCommerzStrategy.name);

  constructor(private readonly config: ConfigService<EnvConfig, true>) {}

  private get baseUrl(): string {
    const isLive = this.config.get("SSLC_IS_LIVE", { infer: true });
    return isLive ? "https://securepay.sslcommerz.com" : "https://sandbox.sslcommerz.com";
  }

  async createCheckoutSession(input: CheckoutSessionInput): Promise<CheckoutSessionResult> {
    const storeId = this.config.get("SSLC_STORE_ID", { infer: true });
    const storePasswd = this.config.get("SSLC_STORE_PASSWD", { infer: true });
    const frontendUrl = this.config.get("FRONTEND_URL", { infer: true });
    const backendUrl = this.config.get("BACKEND_URL", { infer: true });

    const tranId = input.orderNumber;

    if (!storeId || !storePasswd) {
      this.logger.warn(
        `SSLC_STORE_ID / SSLC_STORE_PASSWD unset — returning sandbox checkout URL for ${tranId}`,
      );
      return {
        gateway: this.gateway,
        paymentRef: tranId,
        checkoutUrl: `${frontendUrl}/bn/checkout/result?status=sandbox_ready&gateway=sslcommerz&order=${encodeURIComponent(tranId)}`,
        sandboxSimulated: true,
      };
    }

    const params = new URLSearchParams({
      store_id: storeId,
      store_passwd: storePasswd,
      total_amount: String(Math.round(input.totalAmount)),
      currency: "BDT",
      tran_id: tranId,
      success_url:
        this.config.get("SSLC_SUCCESS_URL", { infer: true }) ||
        `${backendUrl}/webhooks/sslcommerz/success`,
      fail_url:
        this.config.get("SSLC_FAIL_URL", { infer: true }) ||
        `${backendUrl}/webhooks/sslcommerz/fail`,
      cancel_url:
        this.config.get("SSLC_CANCEL_URL", { infer: true }) ||
        `${backendUrl}/webhooks/sslcommerz/cancel`,
      ipn_url:
        this.config.get("SSLC_IPN_URL", { infer: true }) || `${backendUrl}/webhooks/sslcommerz`,
      product_name: `KovaDesk Order ${tranId}`,
      product_category: "Desk Hardware",
      product_profile: "physical-goods",
      shipping_method: "Courier",
      cus_name: input.shippingName,
      cus_email: input.customerEmail,
      cus_add1: input.shippingAddress,
      cus_city: input.shippingCity,
      cus_country: "Bangladesh",
      cus_phone: input.shippingPhone,
      ship_name: input.shippingName,
      ship_add1: input.shippingAddress,
      ship_city: input.shippingCity,
      ship_postcode: "1213",
      ship_country: "Bangladesh",
      value_a: input.orderId,
    });

    const response = await fetch(`${this.baseUrl}/gwprocess/v4/api.php`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });

    const data = (await response.json()) as {
      status?: string;
      GatewayPageURL?: string;
      failedreason?: string;
    };

    if (data.status !== "SUCCESS" || !data.GatewayPageURL) {
      throw new BadRequestException({
        code: "SSLCOMMERZ_INIT_FAILED",
        message: data.failedreason || "SSLCommerz failed to create a payment session.",
      });
    }

    return {
      gateway: this.gateway,
      checkoutUrl: data.GatewayPageURL,
      paymentRef: tranId,
    };
  }

  /**
   * Server-to-server SSLCommerz Validation API verification using val_id.
   * Never trusts redirect query parameters or unsigned POST bodies alone.
   */
  async validateTransaction(valId: string): Promise<SslcValidationResult> {
    const storeId = this.config.get("SSLC_STORE_ID", { infer: true });
    const storePasswd = this.config.get("SSLC_STORE_PASSWD", { infer: true });

    if (!valId || !storeId || !storePasswd) {
      return {
        valid: false,
        status: "UNCONFIGURED_OR_MISSING_VAL_ID",
        tranId: "",
        valId: valId || "",
        amount: 0,
        currency: "BDT",
      };
    }

    const url = new URL(`${this.baseUrl}/validator/api/validationserverAPI.php`);
    url.searchParams.set("val_id", valId);
    url.searchParams.set("store_id", storeId);
    url.searchParams.set("store_passwd", storePasswd);
    url.searchParams.set("format", "json");

    const response = await fetch(url.toString(), { method: "GET" });
    if (!response.ok) {
      return {
        valid: false,
        status: `HTTP_${response.status}`,
        tranId: "",
        valId,
        amount: 0,
        currency: "BDT",
      };
    }

    const payload = (await response.json()) as Record<string, unknown>;
    const status = String(payload.status ?? "");
    const valid = status === "VALID" || status === "VALIDATED";

    return {
      valid,
      status,
      tranId: String(payload.tran_id ?? ""),
      valId: String(payload.val_id ?? valId),
      amount: Number(payload.amount ?? 0),
      currency: String(payload.currency ?? "BDT"),
      raw: payload,
    };
  }
}
