import { randomUUID } from "crypto";
import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { LoggerModule } from "nestjs-pino";
import { validateEnv } from "./common";
import { AddressesModule } from "./modules/addresses/addresses.module";
import { AdminModule } from "./modules/admin/admin.module";
import { AiModule } from "./modules/ai/ai.module";
import { AlertsModule } from "./modules/alerts/alerts.module";
import { AuditModule } from "./modules/audit/audit.module";
import { AuthModule } from "./modules/auth/auth.module";
import { CartModule } from "./modules/cart/cart.module";
import { CompatibilityModule } from "./modules/compatibility/compatibility.module";
import { HealthModule } from "./modules/health/health.module";
import { OrdersModule } from "./modules/orders/orders.module";
import { PaymentsModule } from "./modules/payments/payments.module";
import { PrismaModule } from "./modules/prisma/prisma.module";
import { ProductsModule } from "./modules/products/products.module";
import { ReviewsModule } from "./modules/reviews/reviews.module";
import { WishlistModule } from "./modules/wishlist/wishlist.module";
import { QueuesModule } from "./queues/queues.module";

const isProd = process.env.NODE_ENV === "production";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ["../../.env", ".env"],
      validate: validateEnv,
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        genReqId: (req, res) => {
          const existing = req.headers["x-request-id"];
          const id = typeof existing === "string" && existing.length > 0 ? existing : randomUUID();
          res.setHeader("x-request-id", id);
          return id;
        },
        level: isProd ? "info" : "debug",
        transport: isProd
          ? undefined
          : {
              target: "pino-pretty",
              options: {
                singleLine: true,
                colorize: true,
                translateTime: "SYS:HH:MM:ss.l",
              },
            },
        redact: ["req.headers.authorization", "req.headers.cookie"],
      },
    }),
    PrismaModule,
    AuditModule,
    CompatibilityModule,
    AiModule,
    ReviewsModule,
    AlertsModule,
    QueuesModule,
    HealthModule,
    AuthModule,
    ProductsModule,
    CartModule,
    WishlistModule,
    AddressesModule,
    OrdersModule,
    PaymentsModule,
    AdminModule,
  ],
})
export class AppModule {}
