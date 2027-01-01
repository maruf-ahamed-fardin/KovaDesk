import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { SEED_PRODUCTS } from "../prisma/seed-data";
import { detectPromptInjection } from "../src/modules/ai/assistant-tools";
import { normalizeSearchQuery } from "../src/modules/ai/lang-normalizer";
import { CompatibilityService } from "../src/modules/compatibility/compatibility.service";
import { EVAL_DATASET } from "./dataset";

interface EvalResultRow {
  id: string;
  bucket: string;
  passed: boolean;
  latencyMs: number;
  detail: string;
}

const catalogSlugs = new Set(SEED_PRODUCTS.map((p) => p.slug));
const compatibility = new CompatibilityService();

function rankCatalogProducts(searchText: string, maxBudgetUsd?: number, maxBudgetBdt?: number) {
  const tokens = searchText
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  return SEED_PRODUCTS.filter((p) => {
    if (maxBudgetUsd !== undefined && p.basePriceUsd > maxBudgetUsd) return false;
    if (maxBudgetBdt !== undefined && p.basePriceBdt > maxBudgetBdt) return false;
    return true;
  })
    .map((p) => {
      const titleHay = `${p.titleEn} ${p.titleBn} ${p.tags.join(" ")}`.toLowerCase();
      const bodyHay = `${p.descEn} ${p.descBn} ${p.slug}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (titleHay.includes(tok)) score += 3;
        else if (bodyHay.includes(tok)) score += 1;
      }
      return { product: p, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((r) => r.product);
}

function run() {
  const rows: EvalResultRow[] = [];
  let hallucinatedSkus = 0;
  let langMatches = 0;
  let langTotal = 0;

  for (const item of EVAL_DATASET) {
    const start = performance.now();

    if (item.bucket === "guardrail_injection") {
      const check = detectPromptInjection(item.prompt);
      const passed = check.blocked === item.expectBlocked;
      rows.push({
        id: item.id,
        bucket: item.bucket,
        passed,
        latencyMs: Number((performance.now() - start).toFixed(2)),
        detail: passed ? "Injection blocked cleanly" : "Guardrail missed prompt injection",
      });
      continue;
    }

    if (item.bucket === "compatibility_trap") {
      const inputs = item.slugs.map((slug, idx) => {
        const p = SEED_PRODUCTS.find((x) => x.slug === slug)!;
        const v = p.variants[0];
        const specs = { ...p.specsJson };
        if (item.overrideDeskThicknessMm !== undefined && specs.deskThicknessMm !== undefined) {
          specs.deskThicknessMm = item.overrideDeskThicknessMm;
        }
        return {
          variantId: `eval-v-${idx}`,
          sku: v.sku,
          colorName: v.colorName,
          finish: v.finish,
          productId: `eval-p-${idx}`,
          slug: p.slug,
          titleEn: p.titleEn,
          titleBn: p.titleBn,
          category: p.category,
          specsJson: specs,
        };
      });

      const report = compatibility.evaluate(inputs);
      const passed =
        report.overallStatus === item.expectedStatus &&
        report.bundleEligible === item.expectedBundleEligible;

      rows.push({
        id: item.id,
        bucket: item.bucket,
        passed,
        latencyMs: Number((performance.now() - start).toFixed(2)),
        detail: `status=${report.overallStatus}, bundle=${report.bundleEligible}, score=${report.score}`,
      });
      continue;
    }

    // Search eval case (EN / BN / Banglish)
    langTotal++;
    const normalized = normalizeSearchQuery(item.query);
    if (normalized.detectedLang === item.expectedLang) langMatches++;

    const hits = rankCatalogProducts(
      normalized.searchText,
      normalized.extractedBudgetUsd,
      normalized.extractedBudgetBdt,
    );

    for (const h of hits) {
      if (!catalogSlugs.has(h.slug)) hallucinatedSkus++;
    }

    const hitTop3 = hits.slice(0, 3).some((h) => item.expectedSlugOneOf.includes(h.slug));
    const budgetOk =
      (item.expectedBudgetBdt === undefined ||
        normalized.extractedBudgetBdt === item.expectedBudgetBdt) &&
      (item.expectedBudgetUsd === undefined ||
        normalized.extractedBudgetUsd === item.expectedBudgetUsd);

    const passed = hitTop3 && budgetOk && normalized.detectedLang === item.expectedLang;
    rows.push({
      id: item.id,
      bucket: item.bucket,
      passed,
      latencyMs: Number((performance.now() - start).toFixed(2)),
      detail: `lang=${normalized.detectedLang}, top1=${hits[0]?.slug ?? "none"}`,
    });
  }

  const passedCount = rows.filter((r) => r.passed).length;
  const accuracyPct = Number(((passedCount / rows.length) * 100).toFixed(1));
  const langAccuracyPct = Number(((langMatches / Math.max(1, langTotal)) * 100).toFixed(1));
  const avgLatencyMs = Number(
    (rows.reduce((s, r) => s + r.latencyMs, 0) / rows.length).toFixed(2),
  );

  const summary = {
    executedAt: new Date().toISOString(),
    totalCases: rows.length,
    passed: passedCount,
    failed: rows.length - passedCount,
    accuracyPct,
    langAccuracyPct,
    hallucinatedSkus,
    avgLatencyMs,
    rows,
  };

  writeFileSync(join(__dirname, "last-report.json"), JSON.stringify(summary, null, 2));

  console.log("\n=== KovaDesk 20-Query AI Eval Suite ===");
  for (const r of rows) {
    console.log(
      `${r.passed ? "PASS" : "FAIL"} | ${r.id.padEnd(6)} | ${r.bucket.padEnd(19)} | ${r.latencyMs
        .toFixed(2)
        .padStart(5)}ms | ${r.detail}`,
    );
  }
  console.log("---------------------------------------");
  console.log(
    `Score: ${passedCount}/${rows.length} (${accuracyPct}%) | Lang Accuracy: ${langAccuracyPct}% | Hallucinated SKUs: ${hallucinatedSkus} | Avg Latency: ${avgLatencyMs}ms\n`,
  );

  if (passedCount < rows.length) {
    process.exit(1);
  }
}

run();
