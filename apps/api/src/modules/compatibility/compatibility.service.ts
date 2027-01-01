import { Injectable } from "@nestjs/common";
import {
  CompatibilityCheckItem,
  CompatibilityReport,
  CompatibilityStatus,
  EvaluatedVariantInput,
} from "./compatibility.types";

const num = (specs: Record<string, unknown>, key: string): number | null => {
  const value = specs[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
};

@Injectable()
export class CompatibilityService {
  evaluate(items: EvaluatedVariantInput[]): CompatibilityReport {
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

    // 1. Desk thickness vs. Clamp tolerance check
    const deskItem = items.find(
      (i) =>
        i.category === "DESKS_AND_ARMS" &&
        num(i.specsJson, "deskThicknessMm") !== null &&
        num(i.specsJson, "clampMaxMm") === null,
    );
    const deskThicknessMm = deskItem ? num(deskItem.specsJson, "deskThicknessMm") : null;

    const clampItems = items.filter((i) => num(i.specsJson, "clampMaxMm") !== null);
    let maxClampRequiredMm: number | null = null;

    if (deskThicknessMm !== null && clampItems.length > 0) {
      let clampFailed = false;
      let clampWarned = false;
      const messagesEn: string[] = [];
      const messagesBn: string[] = [];

      for (const clamp of clampItems) {
        const minMm = num(clamp.specsJson, "clampMinMm") ?? 10;
        const maxMm = num(clamp.specsJson, "clampMaxMm") ?? 50;
        maxClampRequiredMm = maxClampRequiredMm === null ? maxMm : Math.min(maxClampRequiredMm, maxMm);

        if (deskThicknessMm < minMm || deskThicknessMm > maxMm) {
          clampFailed = true;
          messagesEn.push(
            `${clamp.titleEn} accepts ${minMm}–${maxMm}mm edges, incompatible with your ${deskThicknessMm}mm desk.`,
          );
          messagesBn.push(
            `${clamp.titleBn} (${minMm}–${maxMm} মিমি) আপনার ${deskThicknessMm} মিমি ডেস্কের সাথে সামঞ্জস্যপূর্ণ নয়।`,
          );
        } else if (maxMm - deskThicknessMm <= 5) {
          clampWarned = true;
          messagesEn.push(
            `${clamp.titleEn} fits ${deskThicknessMm}mm with tight clearance (max ${maxMm}mm).`,
          );
          messagesBn.push(
            `${clamp.titleBn} ${deskThicknessMm} মিমি ডেস্কে বসবে, তবে ক্লিয়ারেন্স কিছুটা কম (সর্বোচ্চ ${maxMm} মিমি)।`,
          );
        }
      }

      if (clampFailed) {
        checks.push({
          code: "CLAMP_FIT",
          status: "fail",
          titleEn: "Desk Clamp Incompatibility",
          titleBn: "ডেস্ক ক্ল্যাম্প সামঞ্জস্যতা ত্রুটি",
          detailEn: messagesEn.join(" "),
          detailBn: messagesBn.join(" "),
        });
      } else if (clampWarned) {
        checks.push({
          code: "CLAMP_FIT",
          status: "warn",
          titleEn: "Tight Clamp Clearance",
          titleBn: "ক্ল্যাম্প ক্লিয়ারেন্স কিছুটা কম",
          detailEn: messagesEn.join(" "),
          detailBn: messagesBn.join(" "),
        });
      } else {
        checks.push({
          code: "CLAMP_FIT",
          status: "pass",
          titleEn: "Clamp Fit Verified",
          titleBn: "ক্ল্যাম্প ফিট যাচাইকৃত",
          detailEn: `All ${clampItems.length} clamp-mounted accessory fits cleanly on your ${deskThicknessMm}mm desk slab.`,
          detailBn: `সব ${clampItems.length}টি ক্ল্যাম্প অ্যাক্সেসরি আপনার ${deskThicknessMm} মিমি ডেস্কে নিরাপদে বসবে।`,
        });
      }
    }

    // 2. USB-C PD Wattage Budget check
    const chargers = items.filter(
      (i) =>
        i.category === "DOCKS_AND_POWER" &&
        num(i.specsJson, "usbCWattage") !== null &&
        num(i.specsJson, "requiredInputWattage") === null &&
        num(i.specsJson, "lengthM") === null &&
        num(i.specsJson, "qiStandard" as never) === null &&
        !i.slug.includes("cable") &&
        !i.slug.includes("magstand"),
    );

    const docks = items.filter((i) => num(i.specsJson, "requiredInputWattage") !== null);
    const poweredAccessories = items.filter(
      (i) =>
        (i.category === "TASK_LIGHTING" || i.slug.includes("magstand")) &&
        num(i.specsJson, "usbCWattage") !== null,
    );

    const totalPowerSupplyW = chargers.reduce(
      (sum, c) => sum + (num(c.specsJson, "usbCWattage") ?? 0),
      0,
    );
    const dockDrawW = docks.reduce(
      (sum, d) => sum + (num(d.specsJson, "requiredInputWattage") ?? 0),
      0,
    );
    const accessoryDrawW = poweredAccessories.reduce(
      (sum, a) => sum + (num(a.specsJson, "usbCWattage") ?? 0),
      0,
    );
    const totalPowerDrawW = dockDrawW + accessoryDrawW;

    if (chargers.length > 0 && totalPowerDrawW > 0) {
      if (totalPowerSupplyW < dockDrawW || totalPowerSupplyW < totalPowerDrawW) {
        checks.push({
          code: "USB_C_WATTAGE",
          status: totalPowerSupplyW < dockDrawW ? "fail" : "warn",
          titleEn: "USB-C Power Headroom Insufficient",
          titleBn: "USB-C পাওয়ার ক্ষমতা পর্যাপ্ত নয়",
          detailEn: `Selected charger supplies ${totalPowerSupplyW}W, but your dock & powered accessories need ${totalPowerDrawW}W combined. Upgrade to Volt 140W GaN.`,
          detailBn: `নির্বাচিত চার্জার ${totalPowerSupplyW}W দেয়, কিন্তু আপনার ডক ও অ্যাক্সেসরিজের মোট ${totalPowerDrawW}W প্রয়োজন। Volt 140W GaN নেওয়ার পরামর্শ।`,
        });
        suggestedUpgrades.push({
          reasonEn: "Add 140W PD 3.1 headroom for your dock and lighting",
          reasonBn: "ডক ও লাইটিংয়ের জন্য ১৪০ ওয়াট পাওয়ার ব্যাকআপ নিন",
          recommendedCategory: "DOCKS_AND_POWER",
          recommendedSlug: "volt-140w-gan-charger",
        });
      } else {
        checks.push({
          code: "USB_C_WATTAGE",
          status: "pass",
          titleEn: "USB-C Wattage Budget Verified",
          titleBn: "USB-C ওয়াটেজ বাজেট নিরাপদ",
          detailEn: `${totalPowerSupplyW}W supply comfortably covers ${totalPowerDrawW}W combined load with ${totalPowerSupplyW - totalPowerDrawW}W headroom.`,
          detailBn: `${totalPowerSupplyW}W পাওয়ার সাপ্লাই আপনার ${totalPowerDrawW}W লোডের জন্য সম্পূর্ণ নিরাপদ।`,
        });
      }
    } else if (docks.length > 0 && chargers.length === 0) {
      checks.push({
        code: "USB_C_WATTAGE",
        status: "pass",
        titleEn: "Self-Powered Studio Dock",
        titleBn: "সেলফ-পাওয়ার্ড স্টুডিও ডক",
        detailEn: `Your dock delivers ${dockDrawW}W PD to your laptop; pair with a braided 240W USB4 cable for clean single-cable routing.`,
        detailBn: `আপনার ডক ল্যাপটপে ${dockDrawW}W PD চার্জ দেয়; সিঙ্গেল-ক্যাবল সেটআপের জন্য ২৪০W USB4 ক্যাবল মানাবে।`,
      });
    }

    // 3. Finish & Color Harmony check
    const finishes = new Set(
      items.map((i) => String(i.specsJson.finish ?? i.finish ?? "matte").toLowerCase()),
    );
    const hasWarmWood = Array.from(finishes).some((f) => f.includes("walnut") || f.includes("wood"));
    const hasCoolSilverOnly =
      items.some((i) => i.colorName.toLowerCase().includes("silver")) &&
      items.some((i) => i.colorName.toLowerCase().includes("walnut"));

    if (items.length >= 2) {
      if (hasCoolSilverOnly && !hasWarmWood) {
        checks.push({
          code: "FINISH_HARMONY",
          status: "warn",
          titleEn: "Mixed Metallic & Wood Tones",
          titleBn: "ভিন্ন ফিনিশ টোন",
          detailEn: "Consider matching Obsidian Matte or Studio Slate finishes for tighter studio cohesion.",
          detailBn: "আরও সামঞ্জস্যপূর্ণ লুকের জন্য অবসিডিয়ান ম্যাট বা স্টুডিও স্লেট ফিনিশ বেছে নিতে পারেন।",
        });
      } else {
        checks.push({
          code: "FINISH_HARMONY",
          status: "pass",
          titleEn: "Cohesive Finish Palette",
          titleBn: "সামঞ্জস্যপূর্ণ ফিনিশ প্যালেট",
          detailEn: "Selected textures and color tones align cleanly with KovaDesk's matte studio palette.",
          detailBn: "নির্বাচিত প্রোডাক্টগুলোর রঙ ও ম্যাট ফিনিশ একে অপরের সাথে সুন্দরভাবে মানানসই।",
        });
      }
    }

    // 4. Lighting complement suggestion
    const hasLighting = items.some((i) => i.category === "TASK_LIGHTING");
    if (!hasLighting && items.length >= 1) {
      suggestedUpgrades.push({
        reasonEn: "Add glare-free task lighting to unlock a 10% multi-category bundle discount",
        reasonBn: "গ্লেয়ার-ফ্রি টাস্ক লাইটিং যোগ করে ১০% বান্ডেল ডিসকাউন্ট আনলক করুন",
        recommendedCategory: "TASK_LIGHTING",
        recommendedSlug: "halo-asym-monitor-light-bar",
      });
    }

    const hasFail = checks.some((c) => c.status === "fail");
    const hasWarn = checks.some((c) => c.status === "warn");

    // Bundle eligibility: 2+ distinct categories with zero hard failures
    const bundleEligible = distinctCategories >= 2 && !hasFail;
    const bundleDiscountPct = bundleEligible ? 10 : 0;

    if (bundleEligible) {
      checks.push({
        code: "BUNDLE_ELIGIBLE",
        status: "pass",
        titleEn: "10% Compatible Bundle Unlocked",
        titleBn: "১০% কমপ্যাটিবল বান্ডেল ডিসকাউন্ট চালু",
        detailEn: `${distinctCategories} compatible categories detected — automatic 10% bundle savings applied.`,
        detailBn: `${distinctCategories}টি সামঞ্জস্যপূর্ণ ক্যাটাগরি মিলে অটোমেটিক ১০% বান্ডেল ডিসকাউন্ট যুক্ত হয়েছে।`,
      });
    } else if (distinctCategories === 1) {
      suggestedUpgrades.push({
        reasonEn: "Add an item from a second category to unlock 10% off your entire desk bundle",
        reasonBn: "দ্বিতীয় কোনো ক্যাটাগরির প্রোডাক্ট যোগ করলে পুরো বান্ডেলে ১০% ছাড় পাবেন",
        recommendedCategory:
          items[0].category === "MECHANICAL_GEAR" ? "TASK_LIGHTING" : "MECHANICAL_GEAR",
      });
    }

    const overallStatus: CompatibilityStatus = hasFail ? "fail" : hasWarn ? "warn" : "pass";
    let score = 100;
    for (const c of checks) {
      if (c.status === "fail") score -= 40;
      if (c.status === "warn") score -= 15;
    }
    score = Math.max(20, Math.min(100, score));

    return {
      overallStatus,
      score,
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
}
