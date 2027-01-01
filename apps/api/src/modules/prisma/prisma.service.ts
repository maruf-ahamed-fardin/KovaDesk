import { Injectable, OnModuleDestroy, OnModuleInit, Logger } from "@nestjs/common";
import { PrismaClient } from "@prisma/client";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit(): Promise<void> {
    // Attempt an eager warmup without blocking server startup if DB is still booting.
    void this.$connect()
      .then(() => this.logger.log("Connected to PostgreSQL via Prisma"))
      .catch((error: unknown) => {
        this.logger.warn(
          `PostgreSQL connection deferred until database is reachable: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
