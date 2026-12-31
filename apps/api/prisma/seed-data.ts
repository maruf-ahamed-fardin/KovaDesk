import type { CouponType, ProductCategory } from "@prisma/client";

export interface SeedVariant {
  sku: string;
  colorName: string;
  colorHex: string;
  finish: string;
  stockQty: number;
  priceDeltaUsd: number;
  priceDeltaBdt: number;
  restockEtaDays?: number;
  imageUrl: string;
}

export interface SeedProduct {
  slug: string;
  titleEn: string;
  titleBn: string;
  descEn: string;
  descBn: string;
  category: ProductCategory;
  basePriceUsd: number;
  basePriceBdt: number;
  specsJson: Record<string, string | number | boolean>;
  hasTurntable360?: boolean;
  media360Urls?: string[];
  galleryUrls: string[];
  altTextEn: string;
  altTextBn: string;
  tags: string[];
  isFeatured?: boolean;
  variants: SeedVariant[];
  reviews: Array<{
    rating: number;
    title: string;
    comment: string;
  }>;
}

const img = (seed: string) =>
  `https://images.unsplash.com/photo-${seed}?auto=format&fit=crop&w=1200&q=85`;

const build360Frames = (slug: string): string[] =>
  Array.from(
    { length: 12 },
    (_, i) => `https://res.cloudinary.com/kovadesk-demo/image/upload/v1/360/${slug}/frame-${String(i + 1).padStart(2, "0")}.webp`,
  );

export const SEED_PRODUCTS: SeedProduct[] = [
  // ==========================================================
  // Category 1: DESKS_AND_ARMS (6 SKUs)
  // ==========================================================
  {
    slug: "kova-walnut-standing-desk-140",
    titleEn: "Kova Walnut Standing Desk 140cm",
    titleBn: "কোভা ওয়ালনাট স্ট্যান্ডিং ডেস্ক ১৪০ সেমি",
    descEn:
      "Dual-motor matte steel frame paired with a 30mm solid American walnut slab. Whisper-quiet 42 dB lift, 4 memory presets, and integrated rear cable trough for clean studio routing.",
    descBn:
      "৩০ মিমি সলিড ওয়ালনাট টপ ও ডুয়াল-মোটর ম্যাট স্টিল ফ্রেম। মাত্র ৪২ ডেসিবেল নীরব উচ্চতা পরিবর্তন, ৪টি মেমোরি প্রিসেট এবং ক্যাবল গোছানোর বিল্ট-ইন ট্রে।",
    category: "DESKS_AND_ARMS",
    basePriceUsd: 549,
    basePriceBdt: 64900,
    specsJson: {
      widthCm: 140,
      depthCm: 70,
      deskThicknessMm: 30,
      heightRangeCm: "62-127",
      maxLoadKg: 120,
      finish: "walnut-obsidian",
      noiseDb: 42,
      warrantyMonths: 60,
    },
    hasTurntable360: true,
    media360Urls: build360Frames("kova-walnut-standing-desk-140"),
    galleryUrls: [img("1593062096033-9a26b09da705"), img("1518455027359-f3f8164ba6bd")],
    altTextEn: "Minimalist 140cm walnut standing desk with matte obsidian legs",
    altTextBn: "ম্যাট কালো পা ও সলিড ওয়ালনাট টপসহ ১৪০ সেমি স্ট্যান্ডিং ডেস্ক",
    tags: ["desk", "standing desk", "walnut", "ergonomic", "dual motor", "table", "coding desk", "bhalo desk"],
    isFeatured: true,
    variants: [
      {
        sku: "KVD-DSK140-WAL",
        colorName: "Walnut / Obsidian",
        colorHex: "#5C4033",
        finish: "matte",
        stockQty: 9,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1593062096033-9a26b09da705"),
      },
      {
        sku: "KVD-DSK140-OAK",
        colorName: "Nordic Oak / Slate",
        colorHex: "#C2A378",
        finish: "matte",
        stockQty: 3,
        priceDeltaUsd: -20,
        priceDeltaBdt: -2400,
        imageUrl: img("1518455027359-f3f8164ba6bd"),
      },
    ],
    reviews: [
      { rating: 5, title: "Rock solid even at standing height", comment: "Zero wobble with dual 27-inch monitors and the walnut finish feels genuinely architectural." },
      { rating: 4, title: "Heavy slab, worth having a helper", comment: "Motor noise is impressively quiet during late-night sessions; just expect a two-person assembly." },
    ],
  },
  {
    slug: "kova-compact-studio-desk-120",
    titleEn: "Kova Compact Studio Desk 120cm",
    titleBn: "কোভা কমপ্যাক্ট স্টুডিও ডেস্ক ১২০ সেমি",
    descEn:
      "Space-efficient 120×60cm ergonomic workstation crafted with a chamfered 25mm matte-laminate oak core. Designed for smaller apartments without sacrificing clamp strength.",
    descBn:
      "ছোট রুম বা ফ্ল্যাটের জন্য ১২০×৬০ সেমি এরগোনোমিক ডেস্ক। ২৫ মিমি চ্যাম্পফার্ড টপ যা মনিটর আর্ম ক্ল্যাম্পের জন্য সম্পূর্ণ নিরাপদ ও মজবুত।",
    category: "DESKS_AND_ARMS",
    basePriceUsd: 329,
    basePriceBdt: 38900,
    specsJson: {
      widthCm: 120,
      depthCm: 60,
      deskThicknessMm: 25,
      maxLoadKg: 90,
      finish: "matte-black",
      warrantyMonths: 36,
    },
    galleryUrls: [img("1524758631624-e2822e304c36")],
    altTextEn: "Compact 120cm minimalist studio desk in matte obsidian",
    altTextBn: "ম্যাট কালো ফিনিশের ১২০ সেমি কমপ্যাক্ট স্টুডিও ডেস্ক",
    tags: ["desk", "compact desk", "small desk", "choto desk", "apartment", "minimalist"],
    variants: [
      {
        sku: "KVD-DSK120-OBS",
        colorName: "Obsidian Matte",
        colorHex: "#0F172A",
        finish: "matte",
        stockQty: 14,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1524758631624-e2822e304c36"),
      },
      {
        sku: "KVD-DSK120-ASH",
        colorName: "Ash White",
        colorHex: "#E2E8F0",
        finish: "matte",
        stockQty: 6,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1524758631624-e2822e304c36"),
      },
    ],
    reviews: [
      { rating: 5, title: "Fits my Dhaka bedroom setup perfectly", comment: "Clean lines and fits my 34-inch ultrawide arm plus speakers with room left over." },
      { rating: 4, title: "Wish the cable tray was wider", comment: "Surface resists fingerprints really well; a slightly deeper tray would hold a brick power strip easier." },
    ],
  },
  {
    slug: "axis-pro-monitor-arm-single",
    titleEn: "Axis Pro Single Monitor Arm",
    titleBn: "অ্যাক্সিস প্রো সিঙ্গেল মনিটর আর্ম",
    descEn:
      "Gas-spring anodized aluminum arm supporting up to 34-inch ultrawide displays (9 kg). Tool-less VESA 75/100 quick plate and heavy-duty clamp for 15–50mm desk edges.",
    descBn:
      "৯ কেজি পর্যন্ত ৩৪ ইঞ্চি আল্ট্রাওয়াইড মনিটর সাপোর্ট করা গ্যাস-স্প্রিং অ্যালুমিনিয়াম আর্ম। ১৫–৫০ মিমি ডেস্ক থিকনেসের জন্য হেভি-ডিউটি ক্ল্যাম্প।",
    category: "DESKS_AND_ARMS",
    basePriceUsd: 119,
    basePriceBdt: 13900,
    specsJson: {
      clampMinMm: 15,
      clampMaxMm: 50,
      maxWeightKg: 9,
      maxScreenInches: 34,
      vesa: "75x75 / 100x100",
      finish: "matte-black",
      warrantyMonths: 36,
    },
    hasTurntable360: true,
    media360Urls: build360Frames("axis-pro-monitor-arm-single"),
    galleryUrls: [img("1527443224154-c4a3942d3acf")],
    altTextEn: "Anodized black gas-spring single monitor arm mounted on desk",
    altTextBn: "ডেস্কে লাগানো ম্যাট কালো গ্যাস-স্প্রিং সিঙ্গেল মনিটর আর্ম",
    tags: ["monitor arm", "vesa", "gas spring", "clamp", "ergonomic", "ultrawide"],
    isFeatured: true,
    variants: [
      {
        sku: "KVD-ARM1-OBS",
        colorName: "Obsidian Black",
        colorHex: "#0F172A",
        finish: "anodized",
        stockQty: 18,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1527443224154-c4a3942d3acf"),
      },
      {
        sku: "KVD-ARM1-SLV",
        colorName: "Brushed Silver",
        colorHex: "#94A3B8",
        finish: "anodized",
        stockQty: 7,
        priceDeltaUsd: 5,
        priceDeltaBdt: 600,
        imageUrl: img("1527443224154-c4a3942d3acf"),
      },
    ],
    reviews: [
      { rating: 5, title: "Effortless height glide", comment: "Holds my 27-inch Studio Display steady with zero sag and hides DisplayPort cables cleanly." },
      { rating: 4, title: "Needs full edge clearance", comment: "Clamp is rock solid on my 30mm walnut desk, just make sure you have no rear lip blocking it." },
    ],
  },
  {
    slug: "axis-dual-monitor-arm",
    titleEn: "Axis Dual Monitor Arm",
    titleBn: "অ্যাক্সিস ডুয়াল মনিটর আর্ম",
    descEn:
      "Dual articulated arms engineered for symmetric 27-inch side-by-side or stacked coding layouts. Reinforced 20–55mm steel clamp resists desk tilt.",
    descBn:
      "দুটো ২৭ ইঞ্চি মনিটর পাশাপাশি বা স্ট্যাক করে ব্যবহারের জন্য শক্তিশালী ডুয়াল আর্ম। ২০–৫৫ মিমি ডেস্কের জন্য রিইনফোর্সড স্টিল ক্ল্যাম্প।",
    category: "DESKS_AND_ARMS",
    basePriceUsd: 189,
    basePriceBdt: 22400,
    specsJson: {
      clampMinMm: 20,
      clampMaxMm: 55,
      maxWeightKg: 16,
      maxScreenInches: 32,
      vesa: "75x75 / 100x100",
      finish: "matte-black",
      warrantyMonths: 36,
    },
    galleryUrls: [img("1547082299-de196ea013d6")],
    altTextEn: "Dual articulated black monitor arm holding two displays",
    altTextBn: "দুটো ডিসপ্লে ধরে রাখা কালো ডুয়াল মনিটর আর্ম",
    tags: ["dual monitor arm", "monitor stand", "coding setup", "vesa", "clamp"],
    variants: [
      {
        sku: "KVD-ARM2-OBS",
        colorName: "Obsidian Black",
        colorHex: "#0F172A",
        finish: "anodized",
        stockQty: 2,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        restockEtaDays: 10,
        imageUrl: img("1547082299-de196ea013d6"),
      },
    ],
    reviews: [
      { rating: 5, title: "Massive desk space reclaimed", comment: "Dual 27-inch monitors float effortlessly; cable channels keep everything invisible." },
      { rating: 4, title: "Slightly firm tension out of box", comment: "Takes two minutes with the included hex key to dial in lighter panels." },
    ],
  },
  {
    slug: "kova-walnut-monitor-shelf",
    titleEn: "Kova Walnut Desk Shelf Riser",
    titleBn: "কোভা ওয়ালনাট ডেস্ক শেলফ রাইজার",
    descEn:
      "Elevated 108cm walnut shelf on bent-steel legs that slides a mechanical keyboard or Mac mini underneath while bringing screens to ergonomic eye level.",
    descBn:
      "১০৮ সেমি ওয়ালনাট ডেস্ক শেলফ—নিচে কিবোর্ড বা মিনি পিসি রাখার জায়গা ও উপরে মনিটর/ড্যাক সাজানোর নিখুঁত উচ্চতা।",
    category: "DESKS_AND_ARMS",
    basePriceUsd: 139,
    basePriceBdt: 16500,
    specsJson: {
      widthCm: 108,
      depthCm: 23,
      heightCm: 11,
      deskThicknessMm: 18,
      maxLoadKg: 25,
      finish: "walnut-obsidian",
      warrantyMonths: 24,
    },
    galleryUrls: [img("1587829741301-dc798b83add3")],
    altTextEn: "Walnut desk shelf riser with aluminum storage bay",
    altTextBn: "ওয়ালনাট ডেস্ক শেলফ রাইজার ও স্টিল বেস",
    tags: ["desk shelf", "riser", "walnut", "organizer", "minimalist setup"],
    variants: [
      {
        sku: "KVD-SHLF-WAL",
        colorName: "Walnut",
        colorHex: "#5C4033",
        finish: "matte",
        stockQty: 11,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1587829741301-dc798b83add3"),
      },
      {
        sku: "KVD-SHLF-OBS",
        colorName: "Obsidian Oak",
        colorHex: "#1E293B",
        finish: "matte",
        stockQty: 0,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        restockEtaDays: 14,
        imageUrl: img("1587829741301-dc798b83add3"),
      },
    ],
    reviews: [
      { rating: 5, title: "Instant calm for the desktop", comment: "Pairs visually with the standing desk and gives my DAC and notebook a dedicated bay." },
      { rating: 5, title: "Zero bow under heavy display", comment: "Bent steel legs feel industrial and rock steady." },
    ],
  },
  {
    slug: "arc-laptop-riser-stand",
    titleEn: "Arc CNC Aluminum Laptop Stand",
    titleBn: "আর্ক সিএনসি অ্যালুমিনিয়াম ল্যাপটপ স্ট্যান্ড",
    descEn:
      "Precision-milled unibody aluminum riser raising 13–16 inch laptops by 15cm with micro-vented thermal deck and protective silicone pads.",
    descBn:
      "১৩–১৬ ইঞ্চি ল্যাপটপকে ১৫ সেমি উঁচুতে রাখার সিএনসি অ্যালুমিনিয়াম স্ট্যান্ড। সিলিকন প্যাড ও ভেন্টেড কুলিং ডিজাইন।",
    category: "DESKS_AND_ARMS",
    basePriceUsd: 59,
    basePriceBdt: 6900,
    specsJson: {
      elevationCm: 15,
      maxLaptopInches: 16,
      weightKg: 0.72,
      finish: "anodized",
      warrantyMonths: 24,
    },
    galleryUrls: [img("1517336714731-489689fd1ca8")],
    altTextEn: "Machined aluminum laptop riser stand in space slate",
    altTextBn: "স্পেস স্লেট রঙের অ্যালুমিনিয়াম ল্যাপটপ স্ট্যান্ড",
    tags: ["laptop stand", "macbook stand", "ergonomic", "aluminum", "cooling"],
    variants: [
      {
        sku: "KVD-LPT-SLV",
        colorName: "Anodized Silver",
        colorHex: "#CBD5E1",
        finish: "anodized",
        stockQty: 22,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1517336714731-489689fd1ca8"),
      },
      {
        sku: "KVD-LPT-OBS",
        colorName: "Space Obsidian",
        colorHex: "#0F172A",
        finish: "anodized",
        stockQty: 15,
        priceDeltaUsd: 4,
        priceDeltaBdt: 450,
        imageUrl: img("1517336714731-489689fd1ca8"),
      },
    ],
    reviews: [
      { rating: 5, title: "Matches MacBook Pro tone exactly", comment: "Zero typing bounce if I tap the lid button, and keeps thermals cool." },
      { rating: 4, title: "Fixed height works for most", comment: "Great ergonomics for me at 5'9\", though tall users may pair with an external monitor." },
    ],
  },

  // ==========================================================
  // Category 2: TASK_LIGHTING (6 SKUs)
  // ==========================================================
  {
    slug: "halo-asym-monitor-light-bar",
    titleEn: "Halo Asymmetric Monitor Light Bar",
    titleBn: "হ্যালো অ্যাসিমেট্রিক মনিটর লাইট বার",
    descEn:
      "Glare-free asymmetric optics illuminate your desk without reflecting onto the screen. CRI 97+, 2700K–6500K stepless dimming, and wireless aluminum puck controller.",
    descBn:
      "স্ক্রিনে রিফ্লেকশন ছাড়া ডেস্কে নরম আলো ছড়ানো অ্যাসিমেট্রিক লাইট বার। CRI 97+, 2700K–6500K ওয়্যারলেস ডিমার পাকসহ।",
    category: "TASK_LIGHTING",
    basePriceUsd: 99,
    basePriceBdt: 11800,
    specsJson: {
      colorTempK: "2700-6500",
      cri: 97,
      usbCWattage: 5,
      maxMonitorThicknessMm: 38,
      finish: "matte-black",
      warrantyMonths: 24,
    },
    galleryUrls: [img("1513506003901-1e6a229e2d15")],
    altTextEn: "Matte black monitor light bar casting warm glare-free desk light",
    altTextBn: "মনিটরের উপরে বসানো ওয়ার্ম ম্যাট ব্ল্যাক লাইট বার",
    tags: ["light bar", "monitor light", "warm light", "coding lamp", "late night", "cri 97", "batti"],
    isFeatured: true,
    variants: [
      {
        sku: "KVD-LBAR-OBS",
        colorName: "Obsidian Matte",
        colorHex: "#0F172A",
        finish: "anodized",
        stockQty: 16,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1513506003901-1e6a229e2d15"),
      },
      {
        sku: "KVD-LBAR-GRY",
        colorName: "Graphite",
        colorHex: "#334155",
        finish: "anodized",
        stockQty: 5,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1513506003901-1e6a229e2d15"),
      },
    ],
    reviews: [
      { rating: 5, title: "Total eye-strain saver after 10pm", comment: "Zero screen glare and the weighted wireless dial feels like high-end hi-fi gear." },
      { rating: 5, title: "True warm 2700K tone", comment: "Colors on physical sketches look accurate and the clamp clears thin curved bezels too." },
    ],
  },
  {
    slug: "halo-desk-lamp-architect",
    titleEn: "Halo Architect Cantilever Desk Lamp",
    titleBn: "হ্যালো আর্কিটেক্ট ক্যান্টিলিভার ডেস্ক ল্যাম্প",
    descEn:
      "Minimalist spring-balanced task lamp with CRI 95+ diffused LED bar, touch memory dimming, and heavy weighted base or optional edge clamp (up to 48mm).",
    descBn:
      "CRI 95+ ডিফিউজড এলইডি বার, টাচ মেমোরি ডিমিং এবং ওয়েটেড বেস বা ৪৮ মিমি ক্ল্যাম্পসহ মিনিমালিস্ট আর্কিটেক্ট ল্যাম্প।",
    category: "TASK_LIGHTING",
    basePriceUsd: 129,
    basePriceBdt: 15400,
    specsJson: {
      colorTempK: "3000-5700",
      cri: 95,
      clampMaxMm: 48,
      usbCWattage: 12,
      finish: "matte-black",
      warrantyMonths: 24,
    },
    galleryUrls: [img("1507473885765-e6ed057f782c")],
    altTextEn: "Cantilever architect desk lamp in matte black steel",
    altTextBn: "ম্যাট কালো স্টিলের আর্কিটেক্ট ক্যান্টিলিভার ডেস্ক ল্যাম্প",
    tags: ["desk lamp", "architect lamp", "reading light", "led lamp", "warm light"],
    variants: [
      {
        sku: "KVD-LMP-OBS",
        colorName: "Matte Black",
        colorHex: "#0F172A",
        finish: "matte",
        stockQty: 12,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1507473885765-e6ed057f782c"),
      },
      {
        sku: "KVD-LMP-CRM",
        colorName: "Warm Stone",
        colorHex: "#D6D3D1",
        finish: "matte",
        stockQty: 4,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1507473885765-e6ed057f782c"),
      },
    ],
    reviews: [
      { rating: 5, title: "Wide even beam for drafting", comment: "Covers my entire desk mat evenly without harsh shadows." },
      { rating: 4, title: "Base footprint is a bit wide", comment: "Worth using the included clamp if you have a 120cm desk." },
    ],
  },
  {
    slug: "lumen-bias-ambient-strip",
    titleEn: "Lumen Bias Monitor Backlight Strip",
    titleBn: "লুমেন বায়াস মনিটর ব্যাকলাইট স্ট্রিপ",
    descEn:
      "True 6500K D65 neutral bias lighting engineered to cut perceived eye fatigue behind 27–34 inch displays. USB-powered with inline brightness slider.",
    descBn:
      "চোখের চাপ কমাতে ২৭–৩৪ ইঞ্চি মনিটরের পেছনের জন্য খাঁটি ৬৫০০K বায়াস লাইট স্ট্রিপ। ইউএসবি পাওয়ারড ও ব্রাইটনেস স্লাইডারসহ।",
    category: "TASK_LIGHTING",
    basePriceUsd: 35,
    basePriceBdt: 4200,
    specsJson: {
      colorTempK: "6500",
      cri: 95,
      usbCWattage: 5,
      stripLengthCm: 150,
      finish: "matte-black",
      warrantyMonths: 12,
    },
    galleryUrls: [img("1550684848-fac1c5b4e853")],
    altTextEn: "Subtle D65 bias backlight behind studio monitor",
    altTextBn: "স্টুডিও মনিটরের পেছনে নরম D65 বায়াস লাইটিং",
    tags: ["bias light", "backlight", "eye care", "ambient", "d65"],
    variants: [
      {
        sku: "KVD-BIAS-D65",
        colorName: "D65 Neutral White",
        colorHex: "#F1F5F9",
        finish: "matte",
        stockQty: 30,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1550684848-fac1c5b4e853"),
      },
    ],
    reviews: [
      { rating: 5, title: "Clean studio glow, not RGB gamer", comment: "Immediate comfort boost during long color-grading and coding nights." },
      { rating: 4, title: "Adhesive works best on clean metal", comment: "Wipe the rear panel with alcohol before sticking." },
    ],
  },
  {
    slug: "solis-walnut-accent-orb",
    titleEn: "Solis Walnut Ambient Desk Lamp",
    titleBn: "সোলিস ওয়ালনাট অ্যাম্বিয়েন্ট ডেস্ক ল্যাম্প",
    descEn:
      "Compact mouth-blown frosted glass globe resting on turned walnut. Emits soft 2700K indirect glow ideal for calm evening setups and video-call background depth.",
    descBn:
      "ওয়ালনাট বেসের ওপর ফ্রস্টেড গ্লাস গ্লোব—সন্ধ্যার কাজের জন্য নরম ২৭০০K আলো ও ভিডিও কলের ব্যাকগ্রাউন্ডে দারুণ সৌন্দর্য।",
    category: "TASK_LIGHTING",
    basePriceUsd: 79,
    basePriceBdt: 9400,
    specsJson: {
      colorTempK: "2700",
      cri: 92,
      usbCWattage: 6,
      finish: "walnut-obsidian",
      warrantyMonths: 24,
    },
    galleryUrls: [img("1519710164239-da123dc03ef4")],
    altTextEn: "Warm frosted glass ambient lamp on turned walnut base",
    altTextBn: "ওয়ালনাট বেসে উষ্ণ ফ্রস্টেড গ্লাস অ্যাম্বিয়েন্ট ল্যাম্প",
    tags: ["ambient lamp", "walnut lamp", "warm", "cozy", "video call"],
    variants: [
      {
        sku: "KVD-ORB-WAL",
        colorName: "Walnut / Frost",
        colorHex: "#5C4033",
        finish: "matte",
        stockQty: 8,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1519710164239-da123dc03ef4"),
      },
    ],
    reviews: [
      { rating: 5, title: "Makes my desk look warm at night", comment: "Love the solid wood weight and gentle brass dimmer switch." },
      { rating: 4, title: "Strictly ambient, not task light", comment: "Pair it with the Halo Light Bar if you also read documents at the desk." },
    ],
  },
  {
    slug: "beam-clip-video-keylight",
    titleEn: "Beam Edge-Lit Video Key Light",
    titleBn: "বিম এজ-লিট ভিডিও কি লাইট",
    descEn:
      "Ultra-thin edge-lit LED panel that produces soft studio key light without bulky softboxes. Includes telescoping desk clamp (up to 52mm) and USB-C PD pass-through.",
    descBn:
      "বড় সফটবক্স ছাড়াই ভিডিও কল বা স্ট্রিমিংয়ে নরম স্টুডিও আলো দেয়। ৫২ মিমি ক্ল্যাম্প ও টেলিস্কোপিং পোলসহ।",
    category: "TASK_LIGHTING",
    basePriceUsd: 109,
    basePriceBdt: 12900,
    specsJson: {
      colorTempK: "2900-7000",
      cri: 96,
      clampMaxMm: 52,
      usbCWattage: 18,
      finish: "matte-black",
      warrantyMonths: 24,
    },
    galleryUrls: [img("1598488035139-bdbb2231ce04")],
    altTextEn: "Slim edge-lit key light on matte black desk clamp pole",
    altTextBn: "ডেস্ক ক্ল্যাম্পে লাগানো স্লিম এজ-লিট ভিডিও কি লাইট",
    tags: ["key light", "video call", "streaming", "creator", "lighting", "zoom light"],
    variants: [
      {
        sku: "KVD-KEY-OBS",
        colorName: "Obsidian Matte",
        colorHex: "#0F172A",
        finish: "anodized",
        stockQty: 10,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1598488035139-bdbb2231ce04"),
      },
    ],
    reviews: [
      { rating: 5, title: "Instant upgrade for client calls", comment: "Natural skin tones with zero harsh flicker on camera." },
      { rating: 4, title: "Slightly tall pole for low shelves", comment: "Easy to dial height; clamp pads protect walnut nicely." },
    ],
  },
  {
    slug: "nova-desk-shelf-underlight",
    titleEn: "Nova Magnetic Under-Shelf Light Bar",
    titleBn: "নোভা ম্যাগনেটিক আন্ডার-শেলফ লাইট বার",
    descEn:
      "Low-profile rechargeable 30cm magnetic light bar that snaps beneath desk shelves to illuminate keyboards and notebooks without cluttering your desktop.",
    descBn:
      "ডেস্ক শেলফের নিচে ম্যাগনেট দিয়ে সহজে বসানো যায় এমন ৩০ সেমি রিচার্জেবল লাইট বার—কিবোর্ড ও নোটবুকে নরম আলো দেয়।",
    category: "TASK_LIGHTING",
    basePriceUsd: 42,
    basePriceBdt: 4950,
    specsJson: {
      colorTempK: "3000-4500",
      cri: 93,
      usbCWattage: 5,
      batteryHours: 14,
      finish: "anodized",
      warrantyMonths: 12,
    },
    galleryUrls: [img("1519389950473-47ba0277781c")],
    altTextEn: "Sleek magnetic light bar illuminating keyboard under desk shelf",
    altTextBn: "ডেস্ক শেলফের নিচে কিবোর্ডের ওপর আলোকিত ম্যাগনেটিক লাইট বার",
    tags: ["under shelf light", "magnetic lamp", "wireless light", "keyboard light"],
    variants: [
      {
        sku: "KVD-NVA-SLV",
        colorName: "Slate Aluminum",
        colorHex: "#475569",
        finish: "anodized",
        stockQty: 19,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1519389950473-47ba0277781c"),
      },
    ],
    reviews: [
      { rating: 5, title: "Cable-free perfection", comment: "USB-C recharge lasts me almost two weeks of evening work." },
      { rating: 4, title: "Wish it remembered last temp", comment: "Defaults to warm white which I prefer anyway." },
    ],
  },

  // ==========================================================
  // Category 3: MECHANICAL_GEAR (6 SKUs)
  // ==========================================================
  {
    slug: "monolith-75-silent-keyboard",
    titleEn: "Monolith 75 Silent Mechanical Keyboard",
    titleBn: "মনোলিথ ৭৫ সাইলেন্ট মেকানিক্যাল কিবোর্ড",
    descEn:
      "Gasket-mounted CNC aluminum 75% keyboard tuned with factory-lubed silent linear switches (~38 dB), poron acoustic foam, hot-swap PCB, and tri-mode wireless.",
    descBn:
      "গ্যাস্কেট-মাউন্ট সিএনসি অ্যালুমিনিয়াম ৭৫% কিবোর্ড। ফ্যাক্টরি-লুবড সাইলেন্ট সুইচ (~৩৮ ডেসিবেল), হট-সওয়্যাপ পিসিবি ও ট্রাই-মোড ওয়্যারলেস।",
    category: "MECHANICAL_GEAR",
    basePriceUsd: 169,
    basePriceBdt: 19900,
    specsJson: {
      layout: "75%",
      noiseDb: 38,
      switchType: "Silent Linear 42g",
      connectivity: "USB-C / 2.4GHz / BT 5.3",
      batteryMah: 4000,
      weightKg: 1.45,
      finish: "anodized",
      warrantyMonths: 24,
    },
    hasTurntable360: true,
    media360Urls: build360Frames("monolith-75-silent-keyboard"),
    galleryUrls: [img("1595225476474-87563907a212"), img("1511467687858-23d96c32e4ae")],
    altTextEn: "CNC aluminum 75% silent mechanical keyboard in matte obsidian",
    altTextBn: "ম্যাট অবসিডিয়ান রঙের সিএনসি অ্যালুমিনিয়াম ৭৫% সাইলেন্ট মেকানিক্যাল কিবোর্ড",
    tags: ["keyboard", "quiet keyboard", "silent keyboard", "late night coding", "rat e coding", "kom sound", "mechanical keyboard", "75%", "wireless"],
    isFeatured: true,
    variants: [
      {
        sku: "KVD-KB75-OBS",
        colorName: "Obsidian Black",
        colorHex: "#0F172A",
        finish: "anodized",
        stockQty: 11,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1595225476474-87563907a212"),
      },
      {
        sku: "KVD-KB75-SLT",
        colorName: "Studio Slate",
        colorHex: "#475569",
        finish: "anodized",
        stockQty: 4,
        priceDeltaUsd: 10,
        priceDeltaBdt: 1200,
        imageUrl: img("1511467687858-23d96c32e4ae"),
      },
    ],
    reviews: [
      { rating: 5, title: "Actually quiet enough for sleeping room", comment: "Typed until 2am without waking my partner. Stabilizers came zero-rattle out of the box." },
      { rating: 5, title: "Flagship aluminum heft", comment: "Feels denser and cleaner than keyboards twice the price, and battery lasts weeks." },
    ],
  },
  {
    slug: "tactile-65-compact-keyboard",
    titleEn: "Kova Tactile 65 Wireless Keyboard",
    titleBn: "কোভা ট্যাকটাইল ৬৫ ওয়্যারলেস কিবোর্ড",
    descEn:
      "Ultra-clean 65% footprint with crisp muted tactile switches (~46 dB), double-shot PBT keycaps, and Mac/Windows toggle. Ideal for tight 120cm desks.",
    descBn:
      "কমপ্যাক্ট ৬৫% লেআউট, মিউটেড ট্যাকটাইল সুইচ (~৪৬ ডেসিবেল), পিবিটি কিক্যাপ এবং ম্যাক/উইন্ডোজ টগল।",
    category: "MECHANICAL_GEAR",
    basePriceUsd: 119,
    basePriceBdt: 13900,
    specsJson: {
      layout: "65%",
      noiseDb: 46,
      switchType: "Muted Tactile 55g",
      connectivity: "USB-C / 2.4GHz / BT 5.1",
      weightKg: 0.92,
      finish: "matte-black",
      warrantyMonths: 24,
    },
    galleryUrls: [img("1587829741301-dc798b83add3")],
    altTextEn: "Compact 65% wireless mechanical keyboard with matte PBT keycaps",
    altTextBn: "ম্যাট পিবিটি কিক্যাপসহ কমপ্যাক্ট ৬৫% ওয়্যারলেস মেকানিক্যাল কিবোর্ড",
    tags: ["keyboard", "65%", "compact keyboard", "tactile", "wireless", "budget keyboard", "kom dame"],
    variants: [
      {
        sku: "KVD-KB65-OBS",
        colorName: "Charcoal / Indigo Esc",
        colorHex: "#1E293B",
        finish: "matte",
        stockQty: 17,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1587829741301-dc798b83add3"),
      },
      {
        sku: "KVD-KB65-CHK",
        colorName: "Chalk White",
        colorHex: "#F1F5F9",
        finish: "matte",
        stockQty: 9,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1587829741301-dc798b83add3"),
      },
    ],
    reviews: [
      { rating: 5, title: "Best daily typing feel under 15k BDT", comment: "Crisp bump without loud office clatter, great PBT texture." },
      { rating: 4, title: "No dedicated function row", comment: "Expected on 65% — fn-layers are well documented and intuitive." },
    ],
  },
  {
    slug: "glide-ergo-wireless-mouse",
    titleEn: "Glide Ergo Silent Wireless Mouse",
    titleBn: "গ্লাইড এরগো সাইলেন্ট ওয়্যারলেস মাউস",
    descEn:
      "Contoured magnesium-scroll ergonomic mouse with whisper-quiet micro-switches, 26,000 DPI optical sensor, and seamless 3-device switching.",
    descBn:
      "আরামদায়ক এরগোনোমিক গ্রিপ, সাইলেন্ট ক্লিক সুইচ, ২৬,০০০ ডিপিআই সেন্সর এবং একসাথে ৩টি ডিভাইস সুইচিং সুবিধা।",
    category: "MECHANICAL_GEAR",
    basePriceUsd: 79,
    basePriceBdt: 9200,
    specsJson: {
      noiseDb: 34,
      dpi: 26000,
      weightKg: 0.088,
      connectivity: "USB-C / 2.4GHz / BT 5.3",
      finish: "matte-black",
      warrantyMonths: 24,
    },
    galleryUrls: [img("1527864550417-7fd91fc51a46")],
    altTextEn: "Sculpted matte black silent ergonomic wireless mouse",
    altTextBn: "ম্যাট কালো সাইলেন্ট এরগোনোমিক ওয়্যারলেস মাউস",
    tags: ["mouse", "silent mouse", "ergonomic mouse", "wireless", "quiet"],
    variants: [
      {
        sku: "KVD-MSE-OBS",
        colorName: "Obsidian Matte",
        colorHex: "#0F172A",
        finish: "matte",
        stockQty: 20,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1527864550417-7fd91fc51a46"),
      },
      {
        sku: "KVD-MSE-SND",
        colorName: "Warm Sand",
        colorHex: "#D6C7B2",
        finish: "matte",
        stockQty: 6,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1527864550417-7fd91fc51a46"),
      },
    ],
    reviews: [
      { rating: 5, title: "My wrist pain vanished in a week", comment: "Almost completely silent clicks and tracks reliably on felt and wood." },
      { rating: 4, title: "Best for medium to large hands", comment: "Battery easily clears 3 weeks per USB-C top-up." },
    ],
  },
  {
    slug: "dial-studio-rotary-macropad",
    titleEn: "Dial Studio CNC Macro Pad",
    titleBn: "ডায়াল স্টুডিও সিএনসি ম্যাক্রো প্যাড",
    descEn:
      "Machined solid aluminum rotary knob + 6 programmable silent keys supporting VIA/QMK. Tune timeline scrubbing, screen brightness, or volume effortlessly.",
    descBn:
      "সলিড অ্যালুমিনিয়াম রোটারি নব ও ৬টি প্রোগ্রামেবল সাইলেন্ট কি (VIA/QMK সাপোর্ট)—ভিডিও এডিটিং ও ভলিউম কন্ট্রোলের জন্য দারুণ।",
    category: "MECHANICAL_GEAR",
    basePriceUsd: 69,
    basePriceBdt: 8200,
    specsJson: {
      keys: 6,
      rotaryEncoder: true,
      firmware: "QMK / VIA",
      connectivity: "USB-C",
      weightKg: 0.41,
      finish: "anodized",
      warrantyMonths: 24,
    },
    galleryUrls: [img("1618384887929-16ec33fab9ef")],
    altTextEn: "Machined aluminum studio macro pad with precision rotary dial",
    altTextBn: "প্রিসিশন রোটারি নবসহ অ্যালুমিনিয়াম ম্যাক্রো প্যাড",
    tags: ["macropad", "knob", "rotary dial", "via", "qmk", "creator", "editing"],
    variants: [
      {
        sku: "KVD-MPD-OBS",
        colorName: "Obsidian",
        colorHex: "#0F172A",
        finish: "anodized",
        stockQty: 13,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1618384887929-16ec33fab9ef"),
      },
    ],
    reviews: [
      { rating: 5, title: "Heavy knob feels unreal", comment: "Mapped it to Figma zoom and Spotify volume in two minutes." },
      { rating: 4, title: "Wired only", comment: "I prefer zero latency anyway, just note it needs a short coiled cable." },
    ],
  },
  {
    slug: "wool-felt-desk-mat-xl",
    titleEn: "Merino Wool Felt Desk Mat XL",
    titleBn: "মেরিনো উল ফেল্ট ডেস্ক ম্যাট এক্সএল",
    descEn:
      "Acoustic-dampening 90×40cm Merino blend felt mat with anti-slip cork backing. Softens mechanical keyboard pitch and frames your entire workspace cleanly.",
    descBn:
      "৯০×৪০ সেমি মেরিনো উল ফেল্ট ডেস্ক ম্যাট ও কর্ক ব্যাকিং—কিবোর্ডের শব্দ কমায় ও ডেস্কের লুক প্রিমিয়াম করে।",
    category: "MECHANICAL_GEAR",
    basePriceUsd: 49,
    basePriceBdt: 5800,
    specsJson: {
      widthCm: 90,
      depthCm: 40,
      thicknessMm: 4,
      material: "Merino Wool Felt / Cork",
      finish: "matte-black",
      warrantyMonths: 12,
    },
    galleryUrls: [img("1616628188502-4a83b1c0e890")],
    altTextEn: "Charcoal Merino wool felt XL desk mat under keyboard and mouse",
    altTextBn: "কিবোর্ড ও মাউসের নিচে চারকোল মেরিনো উল ফেল্ট এক্সএল ডেস্ক ম্যাট",
    tags: ["desk mat", "mouse pad", "felt mat", "wool", "acoustic", "quiet"],
    variants: [
      {
        sku: "KVD-MAT-CHR",
        colorName: "Charcoal",
        colorHex: "#334155",
        finish: "felt",
        stockQty: 26,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1616628188502-4a83b1c0e890"),
      },
      {
        sku: "KVD-MAT-ASH",
        colorName: "Light Slate",
        colorHex: "#CBD5E1",
        finish: "felt",
        stockQty: 11,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1616628188502-4a83b1c0e890"),
      },
    ],
    reviews: [
      { rating: 5, title: "Deepens keyboard sound immediately", comment: "Zero sliding on walnut and edges stay crisp without fraying." },
      { rating: 4, title: "Not for ultra-low-sens FPS gaming", comment: "Great for productivity and coding; use a slick glass pad if you play competitive shooters." },
    ],
  },
  {
    slug: "walnut-wrist-rest-75",
    titleEn: "Solid Walnut Wrist Rest (75% / TKL)",
    titleBn: "সলিড ওয়ালনাট রিস্ট রেস্ট (৭৫%)",
    descEn:
      "Hand-sanded ergonomic palm rest sculpted from solid walnut at an 8-degree slope with beeswax finish and silicone feet to prevent shifting.",
    descBn:
      "সলিড ওয়ালনাট থেকে তৈরি ৮-ডিগ্রি এরগোনোমিক রিস্ট রেস্ট, বিসওয়াক্স ফিনিশ ও নন-স্লিপ সিলিকন ফিটসহ।",
    category: "MECHANICAL_GEAR",
    basePriceUsd: 39,
    basePriceBdt: 4600,
    specsJson: {
      widthCm: 32,
      slopeDeg: 8,
      heightMm: 18,
      finish: "walnut-obsidian",
      warrantyMonths: 12,
    },
    galleryUrls: [img("1618005182384-a83a8bd57fbe")],
    altTextEn: "Hand-finished solid walnut wrist rest matched to 75% keyboard",
    altTextBn: "৭৫% কিবোর্ডের সাথে মানানসই সলিড ওয়ালনাট রিস্ট রেস্ট",
    tags: ["wrist rest", "walnut", "palm rest", "ergonomic", "75%"],
    variants: [
      {
        sku: "KVD-WRST-WAL",
        colorName: "Solid Walnut",
        colorHex: "#5C4033",
        finish: "wood",
        stockQty: 14,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1618005182384-a83a8bd57fbe"),
      },
    ],
    reviews: [
      { rating: 5, title: "Lines up flush with Monolith 75", comment: "Warm grain texture feels way better than cold foam in summer." },
      { rating: 5, title: "Zero slide on wool mat", comment: "Silicone pads grip well and height matches standard aluminum frames." },
    ],
  },

  // ==========================================================
  // Category 4: DOCKS_AND_POWER (6 SKUs)
  // ==========================================================
  {
    slug: "core-tb4-dock-11in1",
    titleEn: "Core Thunderbolt 4 Dock (96W PD)",
    titleBn: "কোর থান্ডারবোল্ট ৪ ডক (৯৬ ওয়াট পিডি)",
    descEn:
      "Single-cable 11-port studio hub delivering 96W host charging, dual 4K60 or single 8K display output, 2.5GbE Ethernet, UHS-II SD reader, and 40Gbps throughput.",
    descBn:
      "একটি মাত্র ক্যাবলে ১১ পোর্ট স্টুডিও ডক: ৯৬ ওয়াট চার্জিং, ডুয়াল ৪K৬০ ডিসপ্লে, ২.৫জিবি ইথারনেট ও এসডি কার্ড রিডার।",
    category: "DOCKS_AND_POWER",
    basePriceUsd: 219,
    basePriceBdt: 25900,
    specsJson: {
      usbCWattage: 96,
      requiredInputWattage: 96,
      ports: 11,
      bandwidthGbps: 40,
      ethernet: "2.5GbE",
      finish: "anodized",
      warrantyMonths: 24,
    },
    galleryUrls: [img("1625842268584-8f32962367e1")],
    altTextEn: "Anodized aluminum 11-in-1 Thunderbolt 4 studio dock",
    altTextBn: "অ্যানোডাইজড অ্যালুমিনিয়াম ১১-ইন-১ থান্ডারবোল্ট ৪ স্টুডিও ডক",
    tags: ["dock", "thunderbolt 4", "usb-c hub", "96w", "single cable", "macbook dock"],
    isFeatured: true,
    variants: [
      {
        sku: "KVD-DCK-TB4-SLT",
        colorName: "Space Slate",
        colorHex: "#334155",
        finish: "anodized",
        stockQty: 8,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1625842268584-8f32962367e1"),
      },
      {
        sku: "KVD-DCK-TB4-OBS",
        colorName: "Obsidian Black",
        colorHex: "#0F172A",
        finish: "anodized",
        stockQty: 0,
        priceDeltaUsd: 10,
        priceDeltaBdt: 1200,
        restockEtaDays: 7,
        imageUrl: img("1625842268584-8f32962367e1"),
      },
    ],
    reviews: [
      { rating: 5, title: "True one-cable workstation", comment: "Dual 4K monitors, SSDs, mic, and Ethernet wake instantly when I dock my MacBook." },
      { rating: 4, title: "Gets mildly warm under full load", comment: "Passive aluminum heatsink does its job with zero fan noise." },
    ],
  },
  {
    slug: "volt-140w-gan-charger",
    titleEn: "Volt 140W GaN 4-Port Desk Charger",
    titleBn: "ভোল্ট ১৪০ ওয়াট GaN ৪-পোর্ট ডেস্ক চার্জার",
    descEn:
      "Desktop GaN III power station with 3× USB-C PD 3.1 (up to 140W single port) and 1× USB-A. Powers a laptop, light bar, phone, and dock cleanly from one braided cord.",
    descBn:
      "GaN III ডেস্ক চার্জার—৩টি USB-C PD 3.1 (১৪০ ওয়াট পর্যন্ত) এবং ১টি USB-A পোর্ট। একটি কর্ডেই ল্যাপটপ, ডক ও লাইট বার চার্জ।",
    category: "DOCKS_AND_POWER",
    basePriceUsd: 89,
    basePriceBdt: 10500,
    specsJson: {
      usbCWattage: 140,
      ports: 4,
      pdStandard: "PD 3.1",
      weightKg: 0.31,
      finish: "matte-black",
      warrantyMonths: 24,
    },
    galleryUrls: [img("1583863788434-e58a36330cf0")],
    altTextEn: "Compact matte black 140W GaN desktop power charger",
    altTextBn: "কমপ্যাক্ট ম্যাট কালো ১৪০ ওয়াট GaN ডেস্কটপ চার্জার",
    tags: ["charger", "gan", "140w", "usb-c", "pd 3.1", "power"],
    variants: [
      {
        sku: "KVD-CHG-140-OBS",
        colorName: "Obsidian Matte",
        colorHex: "#0F172A",
        finish: "matte",
        stockQty: 15,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1583863788434-e58a36330cf0"),
      },
    ],
    reviews: [
      { rating: 5, title: "Replaced three clunky bricks", comment: "Easily drives a 16-inch MacBook Pro alongside my monitor light bar and phone." },
      { rating: 5, title: "Dead silent, zero coil whine", comment: "Braided AC cord keeps the brick tucked under my desk cleanly." },
    ],
  },
  {
    slug: "volt-65w-compact-adapter",
    titleEn: "Volt 65W Travel GaN Adapter",
    titleBn: "ভোল্ট ৬৫ ওয়াট ট্র্যাভেল GaN অ্যাডাপ্টার",
    descEn:
      "Pocket-sized dual USB-C GaN charger suited for ultrabooks, tablets, and light bars. Note: best paired with lightweight USB-C hubs rather than 96W Thunderbolt docks.",
    descBn:
      "হালকা ট্র্যাভেল সাইজ ডুয়াল USB-C ৬৫ ওয়াট GaN চার্জার—আল্ট্রাবুক, ট্যাবলেট ও লাইট বারের জন্য দারুণ।",
    category: "DOCKS_AND_POWER",
    basePriceUsd: 45,
    basePriceBdt: 5300,
    specsJson: {
      usbCWattage: 65,
      ports: 2,
      pdStandard: "PD 3.0",
      weightKg: 0.12,
      finish: "matte-black",
      warrantyMonths: 24,
    },
    galleryUrls: [img("1615526675159-e248c3021d3f")],
    altTextEn: "Compact 65W GaN USB-C travel charger in matte black",
    altTextBn: "কমপ্যাক্ট ৬৫ ওয়াট ম্যাট কালো GaN ট্র্যাভেল চার্জার",
    tags: ["charger", "65w", "travel charger", "gan", "usb-c"],
    variants: [
      {
        sku: "KVD-CHG-65-OBS",
        colorName: "Obsidian Matte",
        colorHex: "#0F172A",
        finish: "matte",
        stockQty: 24,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1615526675159-e248c3021d3f"),
      },
    ],
    reviews: [
      { rating: 5, title: "Lives in my backpack", comment: "Tiny footprint and cool charging curve for my laptop and phone." },
      { rating: 4, title: "Not enough for 96W dock setups", comment: "Glad KovaDesk compatibility checker flagged that before I ordered — grabbed the 140W for home." },
    ],
  },
  {
    slug: "tidy-magnetic-cable-spine",
    titleEn: "Tidy Under-Desk Cable Tray & Spine",
    titleBn: "টাইডি আন্ডার-ডেস্ক ক্যাবল ট্রে ও স্পাইন",
    descEn:
      "Powder-coated steel tray (75cm) + magnetic silicone vertebra channels to hide power strips, adapters, and monitor runs cleanly beneath standing desks.",
    descBn:
      "পাওয়ার স্ট্রিপ ও ক্যাবল লুকাতে ৭৫ সেমি স্টিল ক্যাবল ট্রে এবং ম্যাগনেটিক সিলিকন চ্যানেল।",
    category: "DOCKS_AND_POWER",
    basePriceUsd: 55,
    basePriceBdt: 6500,
    specsJson: {
      widthCm: 75,
      clampMaxMm: 50,
      maxLoadKg: 8,
      finish: "matte-black",
      warrantyMonths: 24,
    },
    galleryUrls: [img("1558494949-ef010cbdcc31")],
    altTextEn: "Powder-coated black under-desk cable management tray",
    altTextBn: "পাউডার-কোটেড কালো আন্ডার-ডেস্ক ক্যাবল ম্যানেজমেন্ট ট্রে",
    tags: ["cable management", "cable tray", "under desk", "clean setup", "wire organizer"],
    variants: [
      {
        sku: "KVD-CBL-TR75-OBS",
        colorName: "Obsidian Matte",
        colorHex: "#0F172A",
        finish: "matte",
        stockQty: 19,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1558494949-ef010cbdcc31"),
      },
    ],
    reviews: [
      { rating: 5, title: "No drill clamps hold super tight", comment: "Hid an entire surge protector plus two laptop bricks in 10 minutes." },
      { rating: 5, title: "No swaying while desk rises", comment: "Essential add-on for standing desk setups." },
    ],
  },
  {
    slug: "magstand-3in1-qi2-charger",
    titleEn: "MagStand 3-in-1 Qi2 Charging Dock",
    titleBn: "ম্যাগস্ট্যান্ড ৩-ইন-১ Qi2 চার্জিং ডক",
    descEn:
      "Weighted machined aluminum stand delivering 15W Qi2 magnetic fast charging for phone, earbuds, and smartwatch in a calm bedside or desk silhouette.",
    descBn:
      "ফোন, ইয়ারবাড ও স্মার্টওয়াচের জন্য ১৫ ওয়াট Qi2 ম্যাগনেটিক ফাস্ট চার্জিং স্ট্যান্ড—সলিড অ্যালুমিনিয়াম বেসসহ।",
    category: "DOCKS_AND_POWER",
    basePriceUsd: 95,
    basePriceBdt: 11200,
    specsJson: {
      usbCWattage: 30,
      qiStandard: "Qi2 15W",
      weightKg: 0.62,
      finish: "anodized",
      warrantyMonths: 24,
    },
    galleryUrls: [img("1591290619762-9b1c95704a7d")],
    altTextEn: "Minimalist 3-in-1 Qi2 magnetic wireless charging stand",
    altTextBn: "মিনিমালিস্ট ৩-ইন-১ Qi2 ম্যাগনেটিক ওয়্যারলেস চার্জিং স্ট্যান্ড",
    tags: ["wireless charger", "qi2", "magsafe", "3-in-1", "phone stand"],
    variants: [
      {
        sku: "KVD-MAG-3N1-OBS",
        colorName: "Obsidian",
        colorHex: "#0F172A",
        finish: "anodized",
        stockQty: 12,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1591290619762-9b1c95704a7d"),
      },
      {
        sku: "KVD-MAG-3N1-SLV",
        colorName: "Silver",
        colorHex: "#CBD5E1",
        finish: "anodized",
        stockQty: 7,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1591290619762-9b1c95704a7d"),
      },
    ],
    reviews: [
      { rating: 5, title: "Heavy enough to lift phone one-handed", comment: "StandBy mode looks clean next to my monitor." },
      { rating: 4, title: "Needs 30W+ adapter", comment: "Works smoothly off my Volt 140W charger." },
    ],
  },
  {
    slug: "braided-usb4-240w-cable-2m",
    titleEn: "Braided USB4 240W Studio Cable (2m)",
    titleBn: "ব্রেইডেড USB4 ২৪০ ওয়াট স্টুডিও ক্যাবল (২ মি)",
    descEn:
      "Tangle-free woven 2m cable certified for 40Gbps data, 8K video, and 240W EPR power delivery with CNC aluminum strain reliefs.",
    descBn:
      "৪০ Gbps ডেটা, ৮K ভিডিও ও ২৪০ ওয়াট চার্জিং সাপোর্টেড ২ মিটার ব্রেইডেড স্টুডিও ক্যাবল ও অ্যালুমিনিয়াম কানেক্টর।",
    category: "DOCKS_AND_POWER",
    basePriceUsd: 29,
    basePriceBdt: 3400,
    specsJson: {
      usbCWattage: 240,
      bandwidthGbps: 40,
      lengthM: 2,
      finish: "matte-black",
      warrantyMonths: 24,
    },
    galleryUrls: [img("1558618666-fcd25c85cd64")],
    altTextEn: "Woven obsidian braided 2m USB4 240W cable",
    altTextBn: "২ মিটার ব্রেইডেড ম্যাট কালো USB4 ২৪০ ওয়াট ক্যাবল",
    tags: ["usb4 cable", "thunderbolt cable", "240w", "braided cable", "2m"],
    variants: [
      {
        sku: "KVD-CBL-U4-OBS",
        colorName: "Obsidian Weave",
        colorHex: "#0F172A",
        finish: "braided",
        stockQty: 35,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1558618666-fcd25c85cd64"),
      },
      {
        sku: "KVD-CBL-U4-SLT",
        colorName: "Slate Weave",
        colorHex: "#64748B",
        finish: "braided",
        stockQty: 18,
        priceDeltaUsd: 0,
        priceDeltaBdt: 0,
        imageUrl: img("1558618666-fcd25c85cd64"),
      },
    ],
    reviews: [
      { rating: 5, title: "Finally a long full-spec cable", comment: "Runs my 4K120 display and 96W charging over a single draped 2m line." },
      { rating: 5, title: "Soft drape, zero memory kinks", comment: "Much nicer than stiff rubber OEM cables." },
    ],
  },
];

export const SEED_PRESETS = [
  {
    slug: "minimalist-coder-setup",
    titleEn: "Minimalist Coder Setup",
    titleBn: "মিনিমালিস্ট কোডার সেটআপ",
    descEn:
      "Quiet late-night typing paired with glare-free illumination, felt acoustics, and a walnut desk shelf — verified compatible with an automatic 10% bundle discount.",
    descBn:
      "নীরব কিবোর্ড, গ্লেয়ার-ফ্রি লাইট বার, ফেল্ট ম্যাট ও ওয়ালনাট শেলফের সামঞ্জস্যপূর্ণ ১০% ছাড়ে বান্ডেল।",
    bundleDiscountPct: 10,
    variantSkus: ["KVD-KB75-OBS", "KVD-LBAR-OBS", "KVD-MAT-CHR", "KVD-WRST-WAL"],
    heroImageUrl: img("1593062096033-9a26b09da705"),
    sortOrder: 1,
  },
  {
    slug: "creator-lighting-kit",
    titleEn: "Creator Lighting Kit",
    titleBn: "ক্রিয়েটর লাইটিং কিট",
    descEn:
      "Camera-ready edge-lit key light, glare-free monitor bar, and D65 bias lighting tuned for crisp skin tones and zero eye strain.",
    descBn:
      "ভিডিও কল ও ক্রিয়েটরদের জন্য এজ-লিট কি লাইট, মনিটর লাইট বার ও D65 বায়াস লাইটের কমপ্লিট সেট।",
    bundleDiscountPct: 10,
    variantSkus: ["KVD-KEY-OBS", "KVD-LBAR-OBS", "KVD-BIAS-D65"],
    heroImageUrl: img("1598488035139-bdbb2231ce04"),
    sortOrder: 2,
  },
  {
    slug: "ergonomic-wfh-duo",
    titleEn: "Ergonomic WFH Foundation",
    titleBn: "এরগোনোমিক ওয়ার্ক-ফ্রম-হোম ফাউন্ডেশন",
    descEn:
      "Solid walnut 140cm standing desk paired with the Axis Pro clamp arm (30mm slab fits 15–50mm tolerance) and tidy cable spine.",
    descBn:
      "১৪০ সেমি ওয়ালনাট স্ট্যান্ডিং ডেস্ক, অ্যাক্সিস প্রো মনিটর আর্ম ও ক্যাবল ট্রের সম্পূর্ণ এরগোনোমিক সেট।",
    bundleDiscountPct: 10,
    variantSkus: ["KVD-DSK140-WAL", "KVD-ARM1-OBS", "KVD-CBL-TR75-OBS"],
    heroImageUrl: img("1518455027359-f3f8164ba6bd"),
    sortOrder: 3,
  },
  {
    slug: "one-cable-pro-power-pack",
    titleEn: "One-Cable Pro Power Pack",
    titleBn: "ওয়ান-ক্যাবল প্রো পাওয়ার প্যাক",
    descEn:
      "Thunderbolt 4 96W studio dock safely paired with the 140W GaN station and braided 240W USB4 cable for zero power bottlenecks.",
    descBn:
      "৯৬ ওয়াট থান্ডারবোল্ট ডক, ১৪০ ওয়াট GaN চার্জার ও ২৪০ ওয়াট USB4 ক্যাবলের নিরাপদ পাওয়ার বান্ডেল।",
    bundleDiscountPct: 10,
    variantSkus: ["KVD-DCK-TB4-SLT", "KVD-CHG-140-OBS", "KVD-CBL-U4-OBS"],
    heroImageUrl: img("1625842268584-8f32962367e1"),
    sortOrder: 4,
  },
];

export const SEED_COUPONS: Array<{
  code: string;
  description: string;
  discountType: CouponType;
  value: number;
  minSpendUsd?: number;
  minSpendBdt?: number;
  maxUses?: number;
}> = [
  {
    code: "WELCOME10",
    description: "10% off your first KovaDesk order",
    discountType: "PERCENT",
    value: 10,
    minSpendUsd: 50,
    minSpendBdt: 5000,
    maxUses: 500,
  },
  {
    code: "DESK15",
    description: "15% off studio orders over $250 / ৳25,000",
    discountType: "PERCENT",
    value: 15,
    minSpendUsd: 250,
    minSpendBdt: 25000,
    maxUses: 200,
  },
  {
    code: "BDT500",
    description: "Flat ৳500 off local BDT orders over ৳8,000",
    discountType: "FIXED_BDT",
    value: 500,
    minSpendBdt: 8000,
    maxUses: 300,
  },
];
