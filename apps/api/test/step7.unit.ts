import assert from "node:assert/strict";
import test from "node:test";
import { BadRequestException } from "@nestjs/common";
import { detectLanguage, normalizeSearchQuery } from "../src/modules/ai/lang-normalizer";
import { VisualSearchService } from "../src/modules/ai/visual-search.service";

test("detectLanguage accurately distinguishes English, Bengali, and Banglish", () => {
  assert.equal(detectLanguage("quiet mechanical keyboard for late night coding"), "en");
  assert.equal(detectLanguage("ছোট ডেস্কের জন্য ওয়ার্ম এলইডি লাইট বার"), "bn");
  assert.equal(detectLanguage("rat e coding er jonno kom sound er keyboard under 8000"), "banglish");
});

test("normalizeSearchQuery expands Banglish intent & extracts BDT/USD budgets", () => {
  const banglish = normalizeSearchQuery("rat e coding er jonno kom sound er keyboard under 8000");
  assert.equal(banglish.detectedLang, "banglish");
  assert.equal(banglish.extractedBudgetBdt, 8000);
  assert.ok(banglish.searchText.includes("quiet"));
  assert.ok(banglish.searchText.includes("silent"));

  const usd = normalizeSearchQuery("walnut monitor stand under $150");
  assert.equal(usd.detectedLang, "en");
  assert.equal(usd.extractedBudgetUsd, 150);
});

test("VisualSearchService rejects unsupported MIME types and executes 2-step fallback cleanly", async () => {
  const fakeGemini = {
    isConfigured: () => false,
    estimateCostUsd: () => 0,
  };
  const fakeProducts = {
    findAll: async ({ q }: { q: string }) => ({
      items: [
        {
          id: `p-${q}`,
          slug: "halo-asym-monitor-light-bar",
          titleEn: "Halo Asymmetric Monitor Light Bar",
          titleBn: "হ্যালো লাইট বার",
        },
      ],
      total: 1,
    }),
  };
  const recorded: unknown[] = [];
  const fakeTelemetry = {
    record: async (entry: unknown) => {
      recorded.push(entry);
    },
  };

  const svc = new VisualSearchService(
    fakeGemini as never,
    fakeProducts as never,
    fakeTelemetry as never,
  );

  await assert.rejects(
    () =>
      svc.searchByDeskImage({
        mimetype: "application/pdf",
        size: 100,
        buffer: Buffer.from("pdf"),
      } as Express.Multer.File),
    (err: unknown) => {
      assert.ok(err instanceof BadRequestException);
      return true;
    },
  );

  const result = await svc.searchByDeskImage({
    mimetype: "image/jpeg",
    size: 1024,
    buffer: Buffer.from("fake-jpeg-bytes"),
  } as Express.Multer.File);

  assert.equal(result.pipeline, "fallback-2step-rrf");
  assert.ok(result.analysis.missingItems.length > 0);
  assert.ok(result.matches.length >= 1);
  assert.equal(recorded.length, 1);
});
