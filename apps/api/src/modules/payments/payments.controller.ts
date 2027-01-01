import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  RawBodyRequest,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { Request, Response } from "express";
import {
  AuthenticatedUser,
  CurrentUser,
  EnvConfig,
  GuestToken,
  OptionalJwtAuthGuard,
} from "../../common";
import { CreateCheckoutDto } from "../orders/dto/orders.dto";
import { OrdersService } from "../orders/orders.service";
import { PaymentsService } from "./payments.service";

@ApiTags("Checkout & Payments")
@Controller()
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly orders: OrdersService,
    private readonly config: ConfigService<EnvConfig, true>,
  ) {}

  @Post("checkout/stripe")
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth("JWT-auth")
  @ApiHeader({ name: "x-guest-token", required: false })
  @ApiOperation({ summary: "Create pending order with atomic reservation & Stripe Checkout USD URL" })
  checkoutStripe(
    @Body() dto: CreateCheckoutDto,
    @CurrentUser() user: AuthenticatedUser | undefined,
    @GuestToken() guestToken: string | undefined,
  ) {
    return this.payments.checkoutStripe({ userId: user?.id, guestToken }, dto);
  }

  @Post("checkout/sslcommerz")
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth("JWT-auth")
  @ApiHeader({ name: "x-guest-token", required: false })
  @ApiOperation({
    summary: "Create pending order with atomic reservation & SSLCommerz/bKash Sandbox BDT URL",
  })
  checkoutSslCommerz(
    @Body() dto: CreateCheckoutDto,
    @CurrentUser() user: AuthenticatedUser | undefined,
    @GuestToken() guestToken: string | undefined,
  ) {
    return this.payments.checkoutSslCommerz({ userId: user?.id, guestToken }, dto);
  }

  @Post("webhooks/stripe")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Stripe signed webhook handler (idempotent via WebhookEvent)" })
  stripeWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers("stripe-signature") signature?: string,
  ) {
    if (!req.rawBody) {
      throw new BadRequestException({
        code: "MISSING_RAW_BODY",
        message: "Raw request body is required to verify Stripe webhook signatures.",
      });
    }
    return this.payments.handleStripeWebhook(req.rawBody, signature);
  }

  @Post("webhooks/sslcommerz")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "SSLCommerz IPN handler (server-side val_id validation + idempotency)" })
  sslCommerzIpn(@Body() body: Record<string, string>) {
    return this.payments.handleSslCommerzIpn(body);
  }

  @Post("webhooks/sslcommerz/success")
  @ApiOperation({ summary: "SSLCommerz browser success callback (verifies val_id before redirect)" })
  async sslCommerzSuccess(@Body() body: Record<string, string>, @Res() res: Response) {
    const frontendUrl = this.config.get("FRONTEND_URL", { infer: true });
    const tranId = body.tran_id ?? "";
    try {
      await this.payments.handleSslCommerzIpn(body);
      res.redirect(
        `${frontendUrl}/bn/checkout/result?status=success&gateway=sslcommerz&order=${encodeURIComponent(tranId)}`,
      );
    } catch {
      res.redirect(
        `${frontendUrl}/bn/checkout/result?status=failed&gateway=sslcommerz&order=${encodeURIComponent(tranId)}`,
      );
    }
  }

  @Post("webhooks/sslcommerz/fail")
  @ApiOperation({ summary: "SSLCommerz browser failure callback (releases reservation)" })
  async sslCommerzFail(@Body() body: Record<string, string>, @Res() res: Response) {
    const frontendUrl = this.config.get("FRONTEND_URL", { infer: true });
    const orderId = body.value_a;
    if (orderId) {
      await this.orders.markOrderCancelledOrFailed(orderId, "SSLCommerz payment failed.");
    }
    res.redirect(
      `${frontendUrl}/bn/checkout/result?status=failed&gateway=sslcommerz&order=${encodeURIComponent(body.tran_id ?? "")}`,
    );
  }

  @Post("webhooks/sslcommerz/cancel")
  @ApiOperation({ summary: "SSLCommerz browser cancel callback (releases reservation)" })
  async sslCommerzCancel(@Body() body: Record<string, string>, @Res() res: Response) {
    const frontendUrl = this.config.get("FRONTEND_URL", { infer: true });
    const orderId = body.value_a;
    if (orderId) {
      await this.orders.markOrderCancelledOrFailed(orderId, "Customer cancelled SSLCommerz payment.");
    }
    res.redirect(
      `${frontendUrl}/bn/checkout/result?status=cancelled&gateway=sslcommerz&order=${encodeURIComponent(body.tran_id ?? "")}`,
    );
  }
}
