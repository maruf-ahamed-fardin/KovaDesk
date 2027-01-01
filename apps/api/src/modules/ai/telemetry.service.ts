import { Injectable, Logger } from "@nestjs/common";
import { AiStatus, DetectedLang, Locale } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

export interface TelemetryRecordInput {
  sessionId?: string | null;
  endpoint: string;
  locale?: Locale;
  detectedLang?: DetectedLang;
  queryText?: string | null;
  toolsCalled?: string[];
  resultCount?: number;
  ttftMs?: number | null;
  totalLatencyMs: number;
  promptTokens?: number;
  completionTokens?: number;
  estimatedCostUsd?: number;
  status?: AiStatus;
  errorMessage?: string | null;
}

@Injectable()
export class AiTelemetryService {
  private readonly logger = new Logger(AiTelemetryService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(input: TelemetryRecordInput): Promise<void> {
    try {
      await this.prisma.aiTelemetryLog.create({
        data: {
          sessionId: input.sessionId ?? null,
          endpoint: input.endpoint,
          locale: input.locale ?? Locale.en,
          detectedLang: input.detectedLang ?? DetectedLang.en,
          queryText: input.queryText?.slice(0, 500) ?? null,
          toolsCalled: input.toolsCalled ?? [],
          resultCount: input.resultCount ?? 0,
          ttftMs: input.ttftMs ?? null,
          totalLatencyMs: Math.max(0, Math.round(input.totalLatencyMs)),
          promptTokens: input.promptTokens ?? 0,
          completionTokens: input.completionTokens ?? 0,
          estimatedCostUsd: input.estimatedCostUsd ?? 0,
          status: input.status ?? AiStatus.OK,
          errorMessage: input.errorMessage?.slice(0, 400) ?? null,
        },
      });
    } catch (err) {
      this.logger.warn(
        `AiTelemetryLog write skipped: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}
