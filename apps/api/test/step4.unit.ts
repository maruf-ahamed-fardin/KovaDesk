import assert from "node:assert/strict";
import test from "node:test";
import { BadRequestException, ConflictException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Currency, PaymentGateway, Prisma, WebhookStatus } from "@prisma/client";
import { OrdersService } from "../src/modules/orders/orders.service";
import { PaymentsService } from "../src/modules/payments/payments.service";
import { SslCommerzStrategy } from "../src/modules/payments/strategies/sslcommerz.strategy";
import { StripeStrategy } from "../src/modules/payments/strategies/stripe.strategy";
import { PrismaService } from "../src/modules/prisma/prisma.service";
import { InvoicePdfService } from "../src/queues/invoice-pdf.service";

test("InvoicePdfService generates valid PDF binary with frozen snapshot prices & gift note", async () => {
  const pdf = new InvoicePdfService();
  const buf = await pdf.generateBuffer({
    orderNumber: "KVD-2026-TEST",
    createdAt: new Date("2026-12-31T10:00:00Z"),
    paidAt: new Date("2026-12-31T10:05:00Z"),
    status: "PAID",
    gateway: "SSLCOMMERZ",
    currency: "BDT",
    exchangeRate: 120,
    customerEmail: "customer@kovadesk.demo",
    subtotalAmount: 19900,
    bundleDiscountAmt: 0,
    discountAmount: 1990,
    shippingAmount: 0,
    totalAmount: 17910,
    couponCodeSnapshot: "WELCOME10",
    giftNote: "Enjoy your quiet late-night coding setup!",
    shippingJson: { recipientName: "Arif Rahman", line1: "Banani", city: "Dhaka", country: "BD" },
    items: [
      {
        skuSnapshot: "KVD-KB75-OBS",
        titleSnapshotEn: "Monolith 75 Silent Mechanical Keyboard",
        titleSnapshotBn: "মনোলিথ ৭৫",
        colorSnapshot: "Obsidian Black",
        finishSnapshot: "anodized",
        unitPrice: 19900,
        quantity: 1,
        lineTotal: 19900,
      },
    ],
  });

  const ascii = buf.toString("latin1");
  const decodeHexText = (raw: string) =>
    raw.replace(/<([0-9a-fA-F]{4,})>/g, (_, hex: string) =>
      Buffer.from(hex, "hex").toString("latin1"),
    );
  const decoded = decodeHexText(ascii);
  assert.ok(ascii.startsWith("%PDF-1."), "Output must start with PDF header");
  assert.ok(decoded.includes("KVD-2026-TEST"), "PDF must include order number");
  assert.ok(decoded.includes("KVD-KB75-OBS"), "PDF must include frozen SKU");
  assert.ok(
    decoded.includes("Enjoy your quiet late-night coding setup!"),
    "PDF must include gift note",
  );
});

test("PaymentsService enforces strict webhook idempotency on duplicate Stripe events", async () => {
  const seen = new Set<string>();
  let paidCalls = 0;

  const fakePrisma = {
    webhookEvent: {
      create: async ({ data }: { data: { gateway: string; externalEventId: string } }) => {
        const key = `${data.gateway}:${data.externalEventId}`;
        if (seen.has(key)) {
          throw new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
            code: "P2002",
            clientVersion: "6.19.3",
          });
        }
        seen.add(key);
        return data;
      },
    },
  } as unknown as PrismaService;

  const fakeOrders = {
    markOrderPaid: async () => {
      paidCalls++;
      return { orderNumber: "KVD-2026-ABCD" };
    },
  } as unknown as OrdersService;

  const svc = new PaymentsService(
    fakePrisma,
    fakeOrders,
    {} as StripeStrategy,
    {} as SslCommerzStrategy,
  );

  const event = {
    id: "evt_unique_123",
    type: "checkout.session.completed" as const,
    data: { object: { id: "cs_test_1", metadata: { orderId: "ord-1" } } },
  };
  const raw = Buffer.from(JSON.stringify(event));

  const first = await svc.processVerifiedStripeEvent(event as never, raw);
  const second = await svc.processVerifiedStripeEvent(event as never, raw);

  assert.equal(first.status, WebhookStatus.PROCESSED);
  assert.equal(first.idempotentDuplicate, undefined);
  assert.equal(second.status, WebhookStatus.IGNORED);
  assert.equal(second.idempotentDuplicate, true);
  assert.equal(paidCalls, 1, "Order must only be marked paid once even when webhook retries");
});

test("PaymentsService rejects SSLCommerz IPN when server-side val_id validation fails", async () => {
  const fakeSslc = {
    validateTransaction: async () => ({
      valid: false,
      status: "INVALID_TRANSACTION",
      tranId: "",
      valId: "forged-val",
      amount: 0,
      currency: "BDT",
    }),
  } as unknown as SslCommerzStrategy;

  const svc = new PaymentsService(
    {} as PrismaService,
    {} as OrdersService,
    {} as StripeStrategy,
    fakeSslc,
  );

  await assert.rejects(
    () => svc.handleSslCommerzIpn({ val_id: "forged-val", tran_id: "KVD-2026-FAKE" }),
    (err: unknown) => {
      assert.ok(err instanceof BadRequestException);
      const body = err.getResponse() as { code?: string };
      assert.equal(body.code, "SSLCOMMERZ_VALIDATION_FAILED");
      return true;
    },
  );
});

test("OrdersService rejects checkout with 409 INSUFFICIENT_STOCK when atomic reservation fails", async () => {
  const fakeCart = {
    getCart: async () => ({
      cartId: "cart-1",
      items: [
        {
          variantId: "v-last-one",
          sku: "KVD-ARM2-OBS",
          titleEn: "Axis Dual Monitor Arm",
          titleBn: "অ্যাক্সিস ডুয়াল আর্ম",
          colorName: "Obsidian",
          finish: "anodized",
          unitUsd: 189,
          unitBdt: 22400,
          lineUsd: 189,
          lineBdt: 22400,
          quantity: 1,
        },
      ],
      subtotalUsd: 189,
      subtotalBdt: 22400,
      bundleDiscountUsd: 0,
      bundleDiscountBdt: 0,
      couponDiscountUsd: 0,
      couponDiscountBdt: 0,
      couponCode: null,
      freeShippingThresholdUsd: 150,
      freeShippingThresholdBdt: 15000,
    }),
  };

  const fakePrisma = {
    $transaction: async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({
        $executeRaw: async () => 0, // Simulates concurrent buyer already reserved the last unit
      }),
  };

  const fakeConfig = {
    get: () => 120,
  } as unknown as ConfigService<never, true>;

  const svc = new OrdersService(
    fakePrisma as unknown as PrismaService,
    fakeCart as never,
    fakeConfig,
    {} as never,
    new InvoicePdfService(),
    {} as never,
  );

  await assert.rejects(
    () =>
      svc.createPendingOrderFromCart(
        { guestToken: "g1" },
        {
          customerEmail: "buyer2@studio.dev",
          shippingAddress: {
            recipientName: "Buyer Two",
            phone: "+8801711111111",
            line1: "Road 10",
            city: "Dhaka",
            postalCode: "1212",
          },
        },
        PaymentGateway.STRIPE,
        Currency.USD,
      ),
    (err: unknown) => {
      assert.ok(err instanceof ConflictException);
      const body = err.getResponse() as { code?: string };
      assert.equal(body.code, "INSUFFICIENT_STOCK");
      return true;
    },
  );
});
