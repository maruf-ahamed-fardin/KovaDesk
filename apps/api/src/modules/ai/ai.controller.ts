import {
  Controller,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Locale, Role } from "@prisma/client";
import {
  DemoProtected,
  DemoSandboxGuard,
  JwtAuthGuard,
  Roles,
  RolesGuard,
} from "../../common";
import { EmbeddingsService } from "./embeddings.service";
import { VisualSearchService } from "./visual-search.service";

@ApiTags("AI & Multimodal Search")
@Controller()
export class AiController {
  constructor(
    private readonly visualSearch: VisualSearchService,
    private readonly embeddings: EmbeddingsService,
  ) {}

  @Post("products/visual-search")
  @UseInterceptors(
    FileInterceptor("image", {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: { image: { type: "string", format: "binary" } },
      required: ["image"],
    },
  })
  @ApiOperation({
    summary: "2-Step Gemini Vision desk photo analysis -> Hybrid RRF catalog recommendations",
  })
  visualSearchDesk(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Query("locale") locale?: string,
  ) {
    return this.visualSearch.searchByDeskImage(file, locale === "bn" ? Locale.bn : Locale.en);
  }

  @Post("admin/ai/backfill-embeddings")
  @UseGuards(JwtAuthGuard, RolesGuard, DemoSandboxGuard)
  @Roles(Role.ADMIN)
  @DemoProtected("AI_EMBED_BACKFILL")
  @ApiBearerAuth("JWT-auth")
  @ApiOperation({ summary: "Admin: generate/refresh 768-dim pgvector embeddings for all active SKUs" })
  backfillEmbeddings() {
    return this.embeddings.backfillAllProducts();
  }
}
