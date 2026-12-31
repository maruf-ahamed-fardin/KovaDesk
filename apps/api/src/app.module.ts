import { randomUUID } from "crypto";
import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { LoggerModule } from "nestjs-pino";
import { validateEnv } from "./common";
import { HealthModule } from "./modules/health/health.module";
import { PrismaModule } from "./modules/prisma/prisma.module";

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
    HealthModule,
  ],
})
export class AppModule {}
