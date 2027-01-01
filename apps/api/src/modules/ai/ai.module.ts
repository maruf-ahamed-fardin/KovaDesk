import { forwardRef, Global, Module } from "@nestjs/common";
import { AiRateLimitGuard } from "../../common";
import { CartModule } from "../cart/cart.module";
import { ProductsModule } from "../products/products.module";
import { AiController } from "./ai.controller";
import { AssistantService } from "./assistant.service";
import { EmbeddingsService } from "./embeddings.service";
import { GeminiService } from "./gemini.service";
import { AiTelemetryService } from "./telemetry.service";
import { VisualSearchService } from "./visual-search.service";

@Global()
@Module({
  imports: [forwardRef(() => ProductsModule), forwardRef(() => CartModule)],
  controllers: [AiController],
  providers: [
    AiRateLimitGuard,
    GeminiService,
    AiTelemetryService,
    EmbeddingsService,
    VisualSearchService,
    AssistantService,
  ],
  exports: [
    GeminiService,
    AiTelemetryService,
    EmbeddingsService,
    VisualSearchService,
    AssistantService,
  ],
})
export class AiModule {}
