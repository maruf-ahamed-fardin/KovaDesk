import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Redis from "ioredis";
import { Pool } from "pg";
import type { EnvConfig } from "../../common";

export interface HealthReport {
  status: "ok" | "degraded";
  db: "up" | "down";
  redis: "up" | "down";
  uptimeSeconds: number;
  timestamp: string;
}

@Injectable()
export class HealthService implements OnModuleDestroy {
  private readonly pool: Pool;
  private readonly redis: Redis;

  constructor(private readonly config: ConfigService<EnvConfig, true>) {
    this.pool = new Pool({
      connectionString: this.config.get("DATABASE_URL", { infer: true }),
      connectionTimeoutMillis: 2000,
      max: 2,
    });

    this.redis = new Redis(this.config.get("REDIS_URL", { infer: true }), {
      lazyConnect: true,
      connectTimeout: 2000,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      retryStrategy: () => null,
    });
    this.redis.on("error", () => {
      // Errors are surfaced through check() readiness status instead of crashing the process.
    });
  }

  async check(): Promise<HealthReport> {
    const [dbUp, redisUp] = await Promise.all([this.checkPostgres(), this.checkRedis()]);
    return {
      status: dbUp && redisUp ? "ok" : "degraded",
      db: dbUp ? "up" : "down",
      redis: redisUp ? "up" : "down",
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }

  private async checkPostgres(): Promise<boolean> {
    try {
      await this.pool.query("SELECT 1");
      return true;
    } catch {
      return false;
    }
  }

  private async checkRedis(): Promise<boolean> {
    try {
      if (this.redis.status === "wait" || this.redis.status === "end") {
        await this.redis.connect();
      }
      const pong = await this.redis.ping();
      return pong === "PONG";
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.allSettled([this.pool.end(), this.redis.quit()]);
  }
}
