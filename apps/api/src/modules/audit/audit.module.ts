import { Global, Injectable, Logger, Module } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

export interface AuditEntryInput {
  actorUserId?: string | null;
  actorIsDemo?: boolean;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async log(entry: AuditEntryInput): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          actorUserId: entry.actorUserId ?? null,
          actorIsDemo: Boolean(entry.actorIsDemo),
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId ?? null,
          metadataJson: (entry.metadata ?? {}) as Prisma.InputJsonValue,
        },
      });
    } catch (err) {
      // Never block request lifecycle if audit logging fails transiently
      this.logger.warn(
        `Audit log write skipped (${entry.action}): ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }
}

@Global()
@Module({
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
