import { forwardRef, Global, Module } from "@nestjs/common";
import { ProductsModule } from "../products/products.module";
import { AiController } from "./ai.controller";
import { EmbeddingsService } from "./embeddings.service";
import { GeminiService } from "./gemini.service";
import { AiTelemetryService } from "./telemetry.service";
import { VisualSearchService } from "./visual-search.service";

@Global()
@Module({
  imports: [forwardRef(() => ProductsModule)],
  controllers: [AiController],
  providers: [GeminiService, AiTelemetryService, EmbeddingsService, VisualSearchService],
  exports: [GeminiService, AiTelemetryService, EmbeddingsService, VisualSearchService],
})
export class AiModule {}
