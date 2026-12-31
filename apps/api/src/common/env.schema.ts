import { z } from "zod";

const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  REDIS_URL: z.string().min(1, "REDIS_URL is required"),
  FRONTEND_URL: z.string().url().default("http://localhost:3000"),
  BACKEND_URL: z.string().url().default("http://localhost:4000"),
  EXCHANGE_RATE_USD_TO_BDT: z.coerce.number().positive().default(120),

  JWT_SECRET: z.string().min(12, "JWT_SECRET must be at least 12 characters"),
  JWT_REFRESH_SECRET: z.string().min(12, "JWT_REFRESH_SECRET must be at least 12 characters"),
  DEMO_MODE_READONLY_ADMIN: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),

  GOOGLE_CLIENT_ID: z.preprocess(emptyToUndefined, z.string().optional()),
  GOOGLE_CLIENT_SECRET: z.preprocess(emptyToUndefined, z.string().optional()),
  GEMINI_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),

  STRIPE_SECRET_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  STRIPE_WEBHOOK_SECRET: z.preprocess(emptyToUndefined, z.string().optional()),

  SSLC_STORE_ID: z.preprocess(emptyToUndefined, z.string().optional()),
  SSLC_STORE_PASSWD: z.preprocess(emptyToUndefined, z.string().optional()),
  SSLC_IS_LIVE: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  SSLC_SUCCESS_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  SSLC_FAIL_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  SSLC_CANCEL_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  SSLC_IPN_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),

  CLOUDINARY_URL: z.preprocess(emptyToUndefined, z.string().optional()),
  RESEND_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  RESEND_FROM_EMAIL: z.string().email().default("alerts@kovadesk.demo"),
});

export type EnvConfig = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): EnvConfig {
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("\n  - ");
    throw new Error(`Invalid environment configuration:\n  - ${details}`);
  }
  return parsed.data;
}
