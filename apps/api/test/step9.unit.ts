import assert from "node:assert/strict";
import test from "node:test";
import { ConfigService } from "@nestjs/config";
import { AlertType, Currency } from "@prisma/client";
import { AlertsService } from "../src/modules/alerts/alerts.module";
import { sanitizeGroundedSummary } from "../src/modules/reviews/reviews.module";

test("sanitizeGroundedSummary strips hallucinated & foreign review IDs", () => {
  const valid = new Set(["rev-real-1", "rev-real-2"]);
  const cleaned = sanitizeGroundedSummary(
    {
      buyersLove: [
        {
          pointEn: "Silent 38 dB typing",
          pointBn: "নীরব টাইপিং",
          sourceReviewIds: ["rev-real-1", "hallucinated-id-999"],
        },
        {
          pointEn: "Fabricated claim with no real review",
          pointBn: "ভুয়া পয়েন্ট",
          sourceReviewIds: ["fake-id-only"],
        },
      ],
      thingsToNote: [
        {
          pointEn: "Heavy 1.45kg CNC frame",
          pointBn: "ভারী অ্যালুমিনিয়াম ফ্রেম",
          sourceReviewIds: ["rev-real-2"],
        },
      ],
    },
    valid,
  );

  assert.equal(cleaned.buyersLove.length, 1);
  assert.deepEqual(cleaned.buyersLove[0].sourceReviewIds, ["rev-real-1"]);
  assert.equal(cleaned.thingsToNote.length, 1);
  assert.deepEqual(cleaned.thingsToNote[0].sourceReviewIds, ["rev-real-2"]);
});

test("AlertsService dispatches restock alerts idempotently and stamps notifiedAt", async () => {
  const stamped: string[] = [];
  const fakePrisma = {
    stockAlert: {
      findMany: async () => [
        {
          id: "alert-1",
          variantId: "var-1",
          email: "buyer@studio.dev",
          type: AlertType.RESTOCK,
          targetPrice: null,
          currency: Currency.BDT,
          notifiedAt: null,
          variant: {
            sku: "KVD-DCK-TB4-OBS",
            colorName: "Obsidian",
            product: { titleEn: "Core TB4 Dock" },
          },
        },
      ],
      update: async ({ where }: { where: { id: string } }) => {
        stamped.push(where.id);
        return {};
      },
    },
  };

  const fakeConfig = {
    get: (k: string) => (k === "RESEND_FROM_EMAIL" ? "alerts@kovadesk.demo" : undefined),
  } as unknown as ConfigService<never, true>;

  const svc = new AlertsService(fakePrisma as never, fakeConfig);
  const count = await svc.dispatchMatchingAlerts("var-1", { newStockQty: 5 });

  assert.equal(count, 1);
  assert.deepEqual(stamped, ["alert-1"]);
});
