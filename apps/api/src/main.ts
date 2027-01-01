import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import cookieParser from "cookie-parser";
import { Logger } from "nestjs-pino";
import { AppModule } from "./app.module";
import { EnvConfig, GlobalHttpExceptionFilter } from "./common";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true, rawBody: true });

  const logger = app.get(Logger);
  app.useLogger(logger);
  app.use(cookieParser());

  const config = app.get<ConfigService<EnvConfig, true>>(ConfigService);
  const port = config.get("PORT", { infer: true });
  const frontendUrl = config.get("FRONTEND_URL", { infer: true });

  app.enableShutdownHooks();

  app.enableCors({
    origin: [frontendUrl, "http://localhost:3000"],
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-guest-token", "x-request-id"],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalFilters(new GlobalHttpExceptionFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle("KovaDesk API")
    .setDescription(
      "AI-Native Minimalist Tech & Desk Setup D2C Store API — Hybrid Search, Agentic Assistant, Compatibility Engine, and Dual Payments.",
    )
    .setVersion("2.0.0")
    .addBearerAuth({ type: "http", scheme: "bearer", bearerFormat: "JWT" }, "JWT-auth")
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup("api/docs", app, document, {
    customSiteTitle: "KovaDesk API Docs",
  });

  await app.listen(port);
  logger.log(`KovaDesk API listening on http://localhost:${port}`);
  logger.log(`Swagger docs available at http://localhost:${port}/api/docs`);
}

bootstrap().catch((err) => {
  console.error("Failed to bootstrap KovaDesk API:", err);
  process.exit(1);
});
