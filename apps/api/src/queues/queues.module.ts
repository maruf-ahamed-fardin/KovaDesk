import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Global, Injectable, Logger, Module, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { OrderStatus } from "@prisma/client";
import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import type { EnvConfig } from "../common";
import { EmbeddingsService } from "../modules/ai/embeddings.service";
import { AlertsService } from "../modules/alerts/alerts.module";
import { PrismaService } from "../modules/prisma/prisma.service";
import { ReviewsService } from "../modules/reviews/reviews.module";
import { InvoicePdfService } from "./invoice-pdf.service";
import { QUEUE_NAMES } from "./queues.constants";

@Injectable()
export class QueuesService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(QueuesService.name);
  private connection: IORedis | null = null;
  private invoiceQueue: Queue | null = null;
  private expiryQueue: Queue | null = null;
  private embeddingsQueue: Queue | null = null;
  private reviewSummaryQueue: Queue | null = null;
  private alertsEmailQueue: Queue | null = null;
  private invoiceWorker: Worker | null = null;
  private expiryWorker: Worker | null = null;
  private embeddingsWorker: Worker | null = null;
  private reviewSummaryWorker: Worker | null = null;
  private alertsEmailWorker: Worker | null = null;

  constructor(
    private readonly config: ConfigService<EnvConfig, true>,
    private readonly prisma: PrismaService,
    private readonly invoicePdf: InvoicePdfService,
    private readonly embeddings: EmbeddingsService,
    private readonly reviews: ReviewsService,
    private readonly alerts: AlertsService,
  ) {}

  async onModuleInit(): Promise<void> {
    if (this.config.get("NODE_ENV", { infer: true }) === "test") {
      return;
    }
    // Initialize BullMQ in background so API startup never blocks if Redis is still warming up.
    void this.initBullMq();
  }

  private async initBullMq(): Promise<void> {
    const redisUrl = this.config.get("REDIS_URL", { infer: true });
    const conn = new IORedis(redisUrl, {
      maxRetriesPerRequest: null,
      lazyConnect: true,
      connectTimeout: 1500,
      retryStrategy: () => null,
    });
    conn.on("error", () => {
      // Handled gracefully when Redis is offline in local environments without Docker
    });

    try {
      await conn.connect();
      await conn.ping();
      this.connection = conn;

      this.invoiceQueue = new Queue(QUEUE_NAMES.INVOICE_PDF, {
        connection: conn.duplicate({ maxRetriesPerRequest: null }),
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: "exponential", delay: 2000 },
          removeOnComplete: 100,
          removeOnFail: 200,
        },
      });

      this.expiryQueue = new Queue(QUEUE_NAMES.ORDER_EXPIRY, {
        connection: conn.duplicate({ maxRetriesPerRequest: null }),
      });

      this.embeddingsQueue = new Queue(QUEUE_NAMES.EMBEDDINGS, {
        connection: conn.duplicate({ maxRetriesPerRequest: null }),
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: "exponential", delay: 3000 },
          removeOnComplete: 100,
        },
      });

      this.reviewSummaryQueue = new Queue(QUEUE_NAMES.REVIEW_SUMMARY, {
        connection: conn.duplicate({ maxRetriesPerRequest: null }),
        defaultJobOptions: { attempts: 2, removeOnComplete: 100 },
      });

      this.alertsEmailQueue = new Queue(QUEUE_NAMES.ALERTS_EMAIL, {
        connection: conn.duplicate({ maxRetriesPerRequest: null }),
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: "exponential", delay: 2000 },
          removeOnComplete: 100,
        },
      });

      this.invoiceWorker = new Worker(
        QUEUE_NAMES.INVOICE_PDF,
        async (job) => {
          const orderId = String(job.data.orderId ?? "");
          if (!orderId) return;
          await this.processInvoicePdfJob(orderId);
        },
        { connection: conn.duplicate({ maxRetriesPerRequest: null }), concurrency: 2 },
      );

      this.expiryWorker = new Worker(
        QUEUE_NAMES.ORDER_EXPIRY,
        async () => {
          await this.releaseExpiredOrdersJob();
        },
        { connection: conn.duplicate({ maxRetriesPerRequest: null }), concurrency: 1 },
      );

      this.embeddingsWorker = new Worker(
        QUEUE_NAMES.EMBEDDINGS,
        async (job) => {
          const productId = String(job.data.productId ?? "");
          if (!productId) return;
          await this.embeddings.embedAndStoreProduct(productId);
        },
        { connection: conn.duplicate({ maxRetriesPerRequest: null }), concurrency: 2 },
      );

      this.reviewSummaryWorker = new Worker(
        QUEUE_NAMES.REVIEW_SUMMARY,
        async (job) => {
          const productId = String(job.data.productId ?? "");
          if (!productId) return;
          await this.reviews.summarizeProductReviews(productId);
        },
        { connection: conn.duplicate({ maxRetriesPerRequest: null }), concurrency: 2 },
      );

      this.alertsEmailWorker = new Worker(
        QUEUE_NAMES.ALERTS_EMAIL,
        async (job) => {
          const { variantId, newStockQty, newPriceUsd, newPriceBdt } = job.data as {
            variantId?: string;
            newStockQty?: number;
            newPriceUsd?: number;
            newPriceBdt?: number;
          };
          if (!variantId) return;
          await this.alerts.dispatchMatchingAlerts(variantId, {
            newStockQty,
            newPriceUsd,
            newPriceBdt,
          });
        },
        { connection: conn.duplicate({ maxRetriesPerRequest: null }), concurrency: 2 },
      );

      await this.expiryQueue.upsertJobScheduler(
        "release-expired-orders-every-10m",
        { every: 10 * 60 * 1000 },
        { name: "release-expired-orders", data: {} },
      );

      this.logger.log(
        "BullMQ queues and workers started (invoice-pdf, order-expiry, embeddings, review-summary, alerts-email)",
      );
    } catch (error) {
      this.logger.warn(
        `BullMQ workers deferred (Redis unreachable): ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      conn.disconnect();
    }
  }

  async enqueueInvoicePdf(orderId: string): Promise<void> {
    if (this.invoiceQueue) {
      await this.invoiceQueue.add("generate-invoice", { orderId }, { jobId: `inv-${orderId}` });
      return;
    }
    // Graceful inline fallback if Redis/BullMQ is offline
    await this.processInvoicePdfJob(orderId);
  }

  async enqueueEmbedding(productId: string): Promise<void> {
    if (this.embeddingsQueue) {
      await this.embeddingsQueue.add("embed-product", { productId });
      return;
    }
    await this.embeddings.embedAndStoreProduct(productId);
  }

  async enqueueReviewSummary(productId: string): Promise<void> {
    if (this.reviewSummaryQueue) {
      await this.reviewSummaryQueue.add("summarize-reviews", { productId });
      return;
    }
    await this.reviews.summarizeProductReviews(productId);
  }

  async enqueueAlertsDispatch(payload: {
    variantId: string;
    newStockQty?: number;
    newPriceUsd?: number;
    newPriceBdt?: number;
  }): Promise<void> {
    if (this.alertsEmailQueue) {
      await this.alertsEmailQueue.add("dispatch-alerts", payload);
      return;
    }
    await this.alerts.dispatchMatchingAlerts(payload.variantId, payload);
  }

  async processInvoicePdfJob(orderId: string): Promise<string | null> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order) return null;

    const buffer = await this.invoicePdf.generateBuffer({
      orderNumber: order.orderNumber,
      createdAt: order.createdAt,
      paidAt: order.paidAt,
      status: order.status,
      gateway: order.gateway,
      currency: order.currency,
      exchangeRate: Number(order.exchangeRate),
      customerEmail: order.customerEmail,
      subtotalAmount: Number(order.subtotalAmount),
      bundleDiscountAmt: Number(order.bundleDiscountAmt),
      discountAmount: Number(order.discountAmount),
      shippingAmount: Number(order.shippingAmount),
      totalAmount: Number(order.totalAmount),
      couponCodeSnapshot: order.couponCodeSnapshot,
      giftNote: order.giftNote,
      shippingJson: (order.shippingJson ?? {}) as Record<string, unknown>,
      items: order.items.map((item) => ({
        skuSnapshot: item.skuSnapshot,
        titleSnapshotEn: item.titleSnapshotEn,
        titleSnapshotBn: item.titleSnapshotBn,
        colorSnapshot: item.colorSnapshot,
        finishSnapshot: item.finishSnapshot,
        unitPrice: Number(item.unitPrice),
        quantity: item.quantity,
        lineTotal: Number(item.lineTotal),
      })),
    });

    const outDir = join(process.cwd(), "tmp", "invoices");
    await mkdir(outDir, { recursive: true });
    const filePath = join(outDir, `${order.orderNumber}.pdf`);
    await writeFile(filePath, buffer);

    const invoiceUrl = `/orders/${order.orderNumber}/invoice`;
    await this.prisma.order.update({
      where: { id: order.id },
      data: { invoiceUrl },
    });

    this.logger.log(`Generated PDF invoice for ${order.orderNumber}`);
    return invoiceUrl;
  }

  async releaseExpiredOrdersJob(): Promise<number> {
    const now = new Date();
    const expiredOrders = await this.prisma.order.findMany({
      where: { status: OrderStatus.PENDING, expiresAt: { lt: now } },
      include: { items: true },
    });

    let released = 0;
    for (const order of expiredOrders) {
      await this.prisma.$transaction(async (tx) => {
        const updated = await tx.order.updateMany({
          where: { id: order.id, status: OrderStatus.PENDING },
          data: { status: OrderStatus.EXPIRED },
        });
        if (updated.count === 0) return;

        for (const item of order.items) {
          await tx.$executeRaw`
            UPDATE "ProductVariant"
            SET "reservedQty" = GREATEST(0, "reservedQty" - ${item.quantity})
            WHERE "id" = ${item.variantId}
          `;
        }

        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            fromStatus: OrderStatus.PENDING,
            toStatus: OrderStatus.EXPIRED,
            note: "Checkout reservation expired after 30 minutes; stock released.",
          },
        });
        released++;
      });
    }

    if (released > 0) {
      this.logger.log(`Released stock for ${released} expired pending order(s)`);
    }
    return released;
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.allSettled([
      this.invoiceWorker?.close(),
      this.expiryWorker?.close(),
      this.embeddingsWorker?.close(),
      this.reviewSummaryWorker?.close(),
      this.alertsEmailWorker?.close(),
      this.invoiceQueue?.close(),
      this.expiryQueue?.close(),
      this.embeddingsQueue?.close(),
      this.reviewSummaryQueue?.close(),
      this.alertsEmailQueue?.close(),
      this.connection?.quit(),
    ]);
  }
}

@Global()
@Module({
  providers: [InvoicePdfService, QueuesService],
  exports: [InvoicePdfService, QueuesService],
})
export class QueuesModule {}
