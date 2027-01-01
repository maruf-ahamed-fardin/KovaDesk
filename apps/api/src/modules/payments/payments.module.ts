import { Module } from "@nestjs/common";
import { OrdersModule } from "../orders/orders.module";
import { PaymentsController } from "./payments.controller";
import { PaymentsService } from "./payments.service";
import { SslCommerzStrategy } from "./strategies/sslcommerz.strategy";
import { StripeStrategy } from "./strategies/stripe.strategy";

@Module({
  imports: [OrdersModule],
  controllers: [PaymentsController],
  providers: [PaymentsService, StripeStrategy, SslCommerzStrategy],
  exports: [PaymentsService],
})
export class PaymentsModule {}
