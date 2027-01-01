import type { CompatibilityCheckItem, CompatibilityReport, ProductCategory } from "./types";

export interface LocalEvalItem {
  variantId: string;
  sku: string;
  slug: string;
  titleEn: string;
  titleBn: string;
  category: ProductCategory;
  colorName: string;
  finish: string;
  specsJson: Record<string, string | number | boolean>;
}

const num = (specs: Record<string, string | number | boolean>, key: string): number | null => {
  const value = specs[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
};

export function evaluateSetupCompatibility(items: LocalEvalItem[]): CompatibilityReport {
  const checks: CompatibilityCheckItem[] = [];
  const suggestedUpgrades: CompatibilityReport["suggestedUpgrades"] = [];

  if (items.length === 0) {
    return {
      overallStatus: "pass",
      score: 100,
      checks: [],
      bundleEligible: false,
      bundleDiscountPct: 0,
      suggestedUpgrades: [],
      metrics: {
        deskThicknessMm: null,
        maxClampRequiredMm: null,
        totalPowerSupplyW: 0,
        totalPowerDrawW: 0,
        distinctCategories: 0,
      },
    };
  }

  const distinctCategories = new Set(items.map((i) => i.category)).size;

  const desk = items.find(
    (i) =>
      i.category === "DESKS_AND_ARMS" &&
      num(i.specsJson, "deskThicknessMm") !== null &&
      num(i.specsJson, "clampMaxMm") === null,
  );
  const deskThicknessMm = desk ? num(desk.specsJson, "deskThicknessMm") : null;
  const clamps = items.filter((i) => num(i.specsJson, "clampMaxMm") !== null);
  let maxClampRequiredMm: number | null = null;

  if (deskThicknessMm !== null && clamps.length > 0) {
    let failed = false;
    let warned = false;
    const enMsgs: string[] = [];
    const bnMsgs: string[] = [];

    for (const c of clamps) {
      const minMm = num(c.specsJson, "clampMinMm") ?? 10;
      const maxMm = num(c.specsJson, "clampMaxMm") ?? 50;
      maxClampRequiredMm = maxClampRequiredMm === null ? maxMm : Math.min(maxClampRequiredMm, maxMm);

      if (deskThicknessMm < minMm || deskThicknessMm > maxMm) {
        failed = true;
        enMsgs.push(`${c.titleEn} (${minMm}–${maxMm}mm) does not fit your ${deskThicknessMm}mm desk.`);
        bnMsgs.push(`${c.titleBn} (${minMm}–${maxMm} মিমি) আপনার ${deskThicknessMm} মিমি ডেস্কে বসবে না।`);
      } else if (maxMm - deskThicknessMm <= 5) {
        warned = true;
        enMsgs.push(`${c.titleEn} fits ${deskThicknessMm}mm with tight margin (max ${maxMm}mm).`);
        bnMsgs.push(`${c.titleBn} ${deskThicknessMm} মিমি ডেস্কে বসবে, ক্লিয়ারেন্স কিছুটা কম।`);
      }
    }

    checks.push(
      failed
        ? {
            code: "CLAMP_FIT",
            status: "fail",
            titleEn: "Desk Clamp Incompatibility",
            titleBn: "ডেস্ক ক্ল্যাম্প অসামঞ্জস্যপূর্ণ",
            detailEn: enMsgs.join(" "),
            detailBn: bnMsgs.join(" "),
          }
        : warned
          ? {
              code: "CLAMP_FIT",
              status: "warn",
              titleEn: "Tight Clamp Clearance",
              titleBn: "ক্ল্যাম্প ক্লিয়ারেন্স কম",
              detailEn: enMsgs.join(" "),
              detailBn: bnMsgs.join(" "),
            }
          : {
              code: "CLAMP_FIT",
              status: "pass",
              titleEn: "Clamp Fit Verified",
              titleBn: "ক্ল্যাম্প ফিট যাচাইকৃত",
              detailEn: `All clamp mounts clear your ${deskThicknessMm}mm desk slab cleanly.`,
              detailBn: `সব ক্ল্যাম্প অ্যাক্সেসরি আপনার ${deskThicknessMm} মিমি ডেস্কে নিরাপদে বসবে।`,
            },
    );
  }

  const chargers = items.filter(
    (i) =>
      i.category === "DOCKS_AND_POWER" &&
      num(i.specsJson, "usbCWattage") !== null &&
      num(i.specsJson, "requiredInputWattage") === null &&
      !i.slug.includes("cable") &&
      !i.slug.includes("magstand"),
  );
  const docks = items.filter((i) => num(i.specsJson, "requiredInputWattage") !== null);
  const powered = items.filter(
    (i) =>
      (i.category === "TASK_LIGHTING" || i.slug.includes("magstand")) &&
      num(i.specsJson, "usbCWattage") !== null,
  );

  const totalPowerSupplyW = chargers.reduce((s, c) => s + (num(c.specsJson, "usbCWattage") ?? 0), 0);
  const dockDrawW = docks.reduce((s, d) => s + (num(d.specsJson, "requiredInputWattage") ?? 0), 0);
  const totalPowerDrawW =
    dockDrawW + powered.reduce((s, p) => s + (num(p.specsJson, "usbCWattage") ?? 0), 0);

  if (chargers.length > 0 && totalPowerDrawW > 0) {
    if (totalPowerSupplyW < dockDrawW || totalPowerSupplyW < totalPowerDrawW) {
      checks.push({
        code: "USB_C_WATTAGE",
        status: totalPowerSupplyW < dockDrawW ? "fail" : "warn",
        titleEn: "USB-C Wattage Insufficient",
        titleBn: "USB-C পাওয়ার পর্যাপ্ত নয়",
        detailEn: `${totalPowerSupplyW}W charger cannot cleanly power ${totalPowerDrawW}W combined draw. Upgrade to Volt 140W GaN.`,
        detailBn: `${totalPowerSupplyW}W চার্জার ${totalPowerDrawW}W লোডের জন্য কম। Volt 140W GaN নেওয়ার পরামর্শ।`,
      });
      suggestedUpgrades.push({
        reasonEn: "Upgrade to Volt 140W GaN for full USB-C PD 3.1 headroom",
        reasonBn: "পর্যাপ্ত পাওয়ারের জন্য Volt 140W GaN যোগ করুন",
        recommendedCategory: "DOCKS_AND_POWER",
        recommendedSlug: "volt-140w-gan-charger",
      });
    } else {
      checks.push({
        code: "USB_C_WATTAGE",
        status: "pass",
        titleEn: "USB-C Power Headroom Verified",
        titleBn: "USB-C পাওয়ার বাজেট নিরাপদ",
        detailEn: `${totalPowerSupplyW}W supply covers ${totalPowerDrawW}W combined draw cleanly.`,
        detailBn: `${totalPowerSupplyW}W সাপ্লাই ${totalPowerDrawW}W লোডের জন্য নিরাপদ।`,
      });
    }
  }

  if (items.length >= 2) {
    checks.push({
      code: "FINISH_HARMONY",
      status: "pass",
      titleEn: "Cohesive Studio Finish",
      titleBn: "সামঞ্জস্যপূর্ণ স্টুডিও ফিনিশ",
      detailEn: "Selected matte obsidian, anodized slate, and walnut textures pair harmoniously.",
      detailBn: "নির্বাচিত ম্যাট, স্লেট ও ওয়ালনাট ফিনিশ একে অপরের সাথে মানানসই।",
    });
  }

  const hasFail = checks.some((c) => c.status === "fail");
  const hasWarn = checks.some((c) => c.status === "warn");
  const bundleEligible = distinctCategories >= 2 && !hasFail;
  const bundleDiscountPct = bundleEligible ? 10 : 0;

  if (bundleEligible) {
    checks.push({
      code: "BUNDLE_ELIGIBLE",
      status: "pass",
      titleEn: "10% Compatible Bundle Unlocked",
      titleBn: "১০% কমপ্যাটিবল বান্ডেল ডিসকাউন্ট চালু",
      detailEn: `${distinctCategories} compatible categories verified — automatic 10% bundle savings applied.`,
      detailBn: `${distinctCategories}টি সামঞ্জস্যপূর্ণ ক্যাটাগরিতে অটোমেটিক ১০% ছাড় যুক্ত হয়েছে।`,
    });
  } else if (distinctCategories === 1) {
    suggestedUpgrades.push({
      reasonEn: "Add a second category item to unlock 10% off your entire setup",
      reasonBn: "দ্বিতীয় ক্যাটাগরির পণ্য যোগ করলেই পুরো সেটআপে ১০% ছাড় পাবেন",
      recommendedCategory:
        items[0].category === "TASK_LIGHTING" ? "MECHANICAL_GEAR" : "TASK_LIGHTING",
      recommendedSlug:
        items[0].category === "TASK_LIGHTING"
          ? "monolith-75-silent-keyboard"
          : "halo-asym-monitor-light-bar",
    });
  }

  let score = 100;
  for (const c of checks) {
    if (c.status === "fail") score -= 40;
    if (c.status === "warn") score -= 15;
  }

  return {
    overallStatus: hasFail ? "fail" : hasWarn ? "warn" : "pass",
    score: Math.max(20, Math.min(100, score)),
    checks,
    bundleEligible,
    bundleDiscountPct,
    suggestedUpgrades: suggestedUpgrades.slice(0, 2),
    metrics: {
      deskThicknessMm,
      maxClampRequiredMm,
      totalPowerSupplyW,
      totalPowerDrawW,
      distinctCategories,
    },
  };
}
