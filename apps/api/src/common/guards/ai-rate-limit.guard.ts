import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  OnModuleDestroy,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request, Response } from "express";
import Redis from "ioredis";
import type { AuthenticatedUser } from "../decorators/auth.decorators";
import type { EnvConfig } from "../env.schema";

const AI_RATE_LIMIT_MAX = 20;
const AI_RATE_LIMIT_WINDOW_SEC = 60;

@Injectable()
export class AiRateLimitGuard implements CanActivate, OnModuleDestroy {
  private readonly redis: Redis | null;
  private readonly memoryBuckets = new Map<string, { count: number; resetAt: number }>();

  constructor(private readonly config: ConfigService<EnvConfig, true>) {
    const redisUrl = this.config.get("REDIS_URL", { infer: true });
    if (redisUrl && this.config.get("NODE_ENV", { infer: true }) !== "test") {
      this.redis = new Redis(redisUrl, {
        lazyConnect: true,
        connectTimeout: 800,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
        retryStrategy: () => null,
      });
      this.redis.on("error", () => {
        // Fallback to in-memory window if Redis is offline
      });
    } else {
      this.redis = null;
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const res = context.switchToHttp().getResponse<Response>();

    const actorKey = req.user?.id
      ? `user:${req.user.id}`
      : `ip:${req.ip || req.socket.remoteAddress || "unknown"}`;

    const { count, ttlSec } = await this.increment(actorKey);
    const remaining = Math.max(0, AI_RATE_LIMIT_MAX - count);

    res.setHeader("X-RateLimit-Limit", String(AI_RATE_LIMIT_MAX));
    res.setHeader("X-RateLimit-Remaining", String(remaining));

    if (count > AI_RATE_LIMIT_MAX) {
      res.setHeader("Retry-After", String(ttlSec));
      throw new HttpException(
        {
          code: "AI_RATE_LIMITED",
          message: `AI rate limit exceeded (${AI_RATE_LIMIT_MAX} requests/minute). Retry in ${ttlSec}s.`,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }

  private async increment(key: string): Promise<{ count: number; ttlSec: number }> {
    const redisKey = `kovadesk:rl:ai:${key}`;
    if (this.redis) {
      try {
        if (this.redis.status === "wait") {
          await this.redis.connect();
        }
        if (this.redis.status === "ready") {
          const count = await this.redis.incr(redisKey);
          if (count === 1) {
            await this.redis.expire(redisKey, AI_RATE_LIMIT_WINDOW_SEC);
          }
          const ttl = await this.redis.ttl(redisKey);
          return { count, ttlSec: ttl > 0 ? ttl : AI_RATE_LIMIT_WINDOW_SEC };
        }
      } catch {
        // Fall through to memory bucket
      }
    }

    const now = Date.now();
    const existing = this.memoryBuckets.get(redisKey);
    if (!existing || existing.resetAt <= now) {
      this.memoryBuckets.set(redisKey, {
        count: 1,
        resetAt: now + AI_RATE_LIMIT_WINDOW_SEC * 1000,
      });
      return { count: 1, ttlSec: AI_RATE_LIMIT_WINDOW_SEC };
    }

    existing.count += 1;
    const ttlSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { count: existing.count, ttlSec };
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis) {
      await this.redis.quit().catch(() => {});
    }
  }
}
