import {
  Body,
  Controller,
  Delete,
  Get,
  Global,
  Injectable,
  Logger,
  Module,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from "@nestjs/swagger";
import { AlertType, Currency } from "@prisma/client";
import { Type } from "class-transformer";
import { IsEmail, IsEnum, IsNumber, IsOptional, IsString, Min } from "class-validator";
import {
  AuthenticatedUser,
  CurrentUser,
  EnvConfig,
  JwtAuthGuard,
} from "../../common";
import { PrismaService } from "../prisma/prisma.service";

export class CreateStockAlertDto {
  @ApiProperty({ description: "ProductVariant UUID" })
  @IsString()
  variantId: string;

  @ApiProperty({ example: "customer@kovadesk.demo" })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({ enum: AlertType, default: AlertType.RESTOCK })
  @IsOptional()
  @IsEnum(AlertType)
  type?: AlertType;

  @ApiPropertyOptional({ description: "Target price for PRICE_DROP alerts" })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  targetPrice?: number;

  @ApiPropertyOptional({ enum: Currency, default: Currency.BDT })
  @IsOptional()
  @IsEnum(Currency)
  currency?: Currency;
}

@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<EnvConfig, true>,
  ) {}

  async subscribe(dto: CreateStockAlertDto) {
    const variant = await this.prisma.productVariant.findUnique({
      where: { id: dto.variantId },
    });
    if (!variant) {
      throw new NotFoundException({ code: "VARIANT_NOT_FOUND", message: "Variant not found." });
    }

    return this.prisma.stockAlert.create({
      data: {
        variantId: dto.variantId,
        email: dto.email.trim().toLowerCase(),
        type: dto.type ?? AlertType.RESTOCK,
        targetPrice: dto.targetPrice ?? null,
        currency: dto.currency ?? Currency.BDT,
      },
    });
  }

  listForEmail(email: string) {
    return this.prisma.stockAlert.findMany({
      where: { email: email.toLowerCase() },
      orderBy: { createdAt: "desc" },
      include: {
        variant: { include: { product: { select: { slug: true, titleEn: true, titleBn: true } } } },
      },
    });
  }

  async remove(id: string, email: string) {
    const res = await this.prisma.stockAlert.deleteMany({
      where: { id, email: email.toLowerCase() },
    });
    if (res.count === 0) {
      throw new NotFoundException({ code: "ALERT_NOT_FOUND", message: "Alert not found." });
    }
    return { deleted: true, id };
  }

  async sendResendEmail(to: string, subject: string, html: string): Promise<{ sent: boolean; mode: "resend" | "preview" }> {
    const apiKey = this.config.get("RESEND_API_KEY", { infer: true });
    const from = this.config.get("RESEND_FROM_EMAIL", { infer: true });

    if (!apiKey) {
      this.logger.log(`[Resend Preview] To: ${to} | Subject: ${subject}`);
      return { sent: true, mode: "preview" };
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, html }),
    });

    if (!res.ok) {
      const body = await res.text();
      this.logger.warn(`Resend API returned ${res.status}: ${body}`);
      return { sent: false, mode: "resend" };
    }
    return { sent: true, mode: "resend" };
  }

  async dispatchMatchingAlerts(
    variantId: string,
    opts: { newStockQty?: number; newPriceUsd?: number; newPriceBdt?: number },
  ): Promise<number> {
    const pending = await this.prisma.stockAlert.findMany({
      where: { variantId, notifiedAt: null },
      include: { variant: { include: { product: true } } },
    });

    let dispatched = 0;
    for (const alert of pending) {
      const triggerRestock =
        alert.type === AlertType.RESTOCK && (opts.newStockQty ?? 0) > 0;

      const currentPrice =
        alert.currency === Currency.BDT ? opts.newPriceBdt : opts.newPriceUsd;
      const triggerPriceDrop =
        alert.type === AlertType.PRICE_DROP &&
        currentPrice !== undefined &&
        (alert.targetPrice === null || currentPrice <= Number(alert.targetPrice));

      if (!triggerRestock && !triggerPriceDrop) continue;

      const title = alert.variant.product.titleEn;
      const subject = triggerRestock
        ? `Back in Stock: ${title} (${alert.variant.sku})`
        : `Price Drop Alert: ${title} (${alert.variant.sku})`;

      const html = `
        <div style="font-family:Inter,sans-serif;color:#0F172A;max-width:520px;margin:0 auto;">
          <h2 style="margin-bottom:8px;">KovaDesk Studio Alert</h2>
          <p>${subject}</p>
          <p><strong>${title}</strong> (${alert.variant.colorName}) is ready for your desk setup.</p>
        </div>`;

      const delivery = await this.sendResendEmail(alert.email, subject, html);
      if (delivery.sent) {
        await this.prisma.stockAlert.update({
          where: { id: alert.id },
          data: { notifiedAt: new Date() },
        });
        dispatched++;
      }
    }

    return dispatched;
  }
}

@ApiTags("Stock & Price Alerts")
@Controller("alerts")
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Post()
  @ApiOperation({ summary: "Subscribe to Back-in-Stock or Price-Drop Resend email alert" })
  subscribe(@Body() dto: CreateStockAlertDto) {
    return this.alerts.subscribe(dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth("JWT-auth")
  @ApiOperation({ summary: "List active alerts for authenticated user" })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.alerts.listForEmail(user.email);
  }

  @Delete(":id")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth("JWT-auth")
  @ApiOperation({ summary: "Unsubscribe / remove an alert" })
  remove(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.alerts.remove(id, user.email);
  }
}

@Global()
@Module({
  controllers: [AlertsController],
  providers: [AlertsService],
  exports: [AlertsService],
})
export class AlertsModule {}
