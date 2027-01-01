import type { DetectedLang } from "@prisma/client";

const BANGLISH_MAP: Record<string, string[]> = {
  rat: ["late night", "quiet"],
  rate: ["late night", "quiet"],
  raat: ["late night", "quiet"],
  coding: ["coding", "developer", "keyboard"],
  jonno: [],
  kom: ["quiet", "budget", "low"],
  sound: ["quiet", "silent", "acoustic"],
  shobdo: ["quiet", "silent"],
  batti: ["light", "lamp", "light bar"],
  alo: ["light", "warm light", "lamp"],
  choto: ["compact", "small"],
  boro: ["140cm", "large"],
  dame: ["budget", "affordable"],
  dam: ["price", "budget"],
  bhalo: ["featured", "ergonomic"],
  table: ["desk", "standing desk"],
  kibord: ["keyboard", "mechanical keyboard"],
  maus: ["mouse", "silent mouse"],
  tar: ["cable", "cable management"],
  chajar: ["charger", "gan"],
};

const BANGLISH_MARKERS = new Set([
  "jonno",
  "koto",
  "taka",
  "bhalo",
  "valo",
  "choto",
  "kom",
  "dame",
  "batti",
  "alo",
  "shobdo",
  "rat",
  "raat",
  "lage",
  "lagbe",
  "er",
  "ar",
  "kichu",
  "ekta",
  "akta",
  "amar",
  "deske",
  "kibord",
]);

export interface NormalizedQuery {
  original: string;
  searchText: string;
  detectedLang: DetectedLang;
  extractedBudgetBdt?: number;
  extractedBudgetUsd?: number;
}

export function detectLanguage(text: string): DetectedLang {
  if (/[\u0980-\u09FF]/.test(text)) {
    return "bn";
  }
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  let banglishHits = 0;
  for (const token of tokens) {
    if (BANGLISH_MARKERS.has(token)) banglishHits++;
  }
  return banglishHits >= 1 ? "banglish" : "en";
}

export function normalizeSearchQuery(raw: string): NormalizedQuery {
  const original = raw.trim();
  const detectedLang = detectLanguage(original);

  let extractedBudgetBdt: number | undefined;
  let extractedBudgetUsd: number | undefined;

  // Match patterns like "under 8000", "৳15,000", "15000 taka", "$150", "under $200"
  const usdMatch = original.match(/\$\s*([0-9][0-9,]*(?:\.[0-9]+)?)/);
  if (usdMatch) {
    extractedBudgetUsd = Number(usdMatch[1].replace(/,/g, ""));
  } else {
    const bdtExplicit = original.match(/(?:৳|bdt|tk|taka)\s*([0-9][0-9,]*)|([0-9][0-9,]*)\s*(?:tk|taka|bdt)/i);
    if (bdtExplicit) {
      const rawNum = bdtExplicit[1] || bdtExplicit[2];
      extractedBudgetBdt = Number(rawNum.replace(/,/g, ""));
    } else {
      const underMatch = original.match(/(?:under|below|within|moddhe)\s+([0-9][0-9,]*)/i);
      if (underMatch) {
        const val = Number(underMatch[1].replace(/,/g, ""));
        if (val >= 1000) extractedBudgetBdt = val;
        else if (val > 0) extractedBudgetUsd = val;
      }
    }
  }

  const tokens = original
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);

  const expanded = new Set<string>(tokens);
  for (const tok of tokens) {
    const synonyms = BANGLISH_MAP[tok];
    if (synonyms) {
      for (const s of synonyms) {
        for (const piece of s.split(" ")) expanded.add(piece);
      }
    }
  }

  // Bengali keyword boost for common shopping intents
  if (detectedLang === "bn") {
    if (original.includes("কিবোর্ড")) expanded.add("keyboard");
    if (original.includes("সাইলেন্ট") || original.includes("নীরব")) {
      expanded.add("silent");
      expanded.add("quiet");
    }
    if (original.includes("লাইট") || original.includes("ল্যাম্প")) {
      expanded.add("light");
      expanded.add("lamp");
    }
    if (original.includes("ডেস্ক") || original.includes("টেবিল")) expanded.add("desk");
    if (original.includes("ডক") || original.includes("চার্জার")) {
      expanded.add("dock");
      expanded.add("charger");
    }
    if (original.includes("মাউস")) expanded.add("mouse");
    if (original.includes("ছোট")) expanded.add("compact");
  }

  return {
    original,
    searchText: Array.from(expanded).join(" "),
    detectedLang,
    extractedBudgetBdt,
    extractedBudgetUsd,
  };
}
