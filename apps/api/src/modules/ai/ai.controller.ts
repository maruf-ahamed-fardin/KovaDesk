import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiHeader,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Locale, Role } from "@prisma/client";
import type { Response } from "express";
import {
  AiRateLimitGuard,
  AuthenticatedUser,
  CurrentUser,
  DemoProtected,
  DemoSandboxGuard,
  GuestToken,
  JwtAuthGuard,
  OptionalJwtAuthGuard,
  Roles,
  RolesGuard,
} from "../../common";
import { AssistantService } from "./assistant.service";
import { AssistantChatDto } from "./dto/ai.dto";
import { EmbeddingsService } from "./embeddings.service";
import { VisualSearchService } from "./visual-search.service";

@ApiTags("AI & Multimodal Search")
@Controller()
export class AiController {
  constructor(
    private readonly visualSearch: VisualSearchService,
    private readonly embeddings: EmbeddingsService,
    private readonly assistant: AssistantService,
  ) {}

  @Post("products/visual-search")
  @UseGuards(OptionalJwtAuthGuard, AiRateLimitGuard)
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

  @Post("ai/assistant/chat")
  @UseGuards(OptionalJwtAuthGuard, AiRateLimitGuard)
  @ApiBearerAuth("JWT-auth")
  @ApiHeader({ name: "x-guest-token", required: false })
  @ApiOperation({
    summary: "Unified SSE streaming Agentic AI Shopping Assistant (5 server-validated tools, 20 req/min)",
  })
  async assistantChat(
    @Body() dto: AssistantChatDto,
    @CurrentUser() user: AuthenticatedUser | undefined,
    @GuestToken() guestToken: string | undefined,
    @Res() res: Response,
  ) {
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    const writeEvent = (event: { type: string }) => {
      if (res.writableEnded) return;
      res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
    };

    await this.assistant.streamChat(
      {
        message: dto.message,
        sessionId: dto.sessionId,
        locale: dto.locale ?? Locale.en,
        actor: { userId: user?.id, guestToken },
      },
      writeEvent,
    );

    if (!res.writableEnded) {
      res.end();
    }
  }

  @Get("ai/sessions")
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth("JWT-auth")
  @ApiHeader({ name: "x-guest-token", required: false })
  @ApiOperation({ summary: "List persisted AI Assistant chat sessions for current user/guest" })
  listSessions(
    @CurrentUser() user: AuthenticatedUser | undefined,
    @GuestToken() guestToken: string | undefined,
  ) {
    return this.assistant.listSessions({ userId: user?.id, guestToken });
  }

  @Get("ai/sessions/:id")
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth("JWT-auth")
  @ApiHeader({ name: "x-guest-token", required: false })
  @ApiOperation({ summary: "Retrieve full message history for a persisted AI Assistant session" })
  getSession(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser | undefined,
    @GuestToken() guestToken: string | undefined,
  ) {
    return this.assistant.getSession(id, { userId: user?.id, guestToken });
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
