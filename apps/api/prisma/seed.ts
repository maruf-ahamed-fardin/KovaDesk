import { Currency, Locale, OrderStatus, PaymentGateway, PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { SEED_COUPONS, SEED_PRESETS, SEED_PRODUCTS } from "./seed-data";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding KovaDesk v2 database (idempotent)...");

  // 1. Demo Users (Customer + Admin with isDemo: true)
  const customerHash = await bcrypt.hash("KovaDemoCustomer2026!", 10);
  const adminHash = await bcrypt.hash("KovaDemoAdmin2026!", 10);

  const demoCustomer = await prisma.user.upsert({
    where: { email: "customer@kovadesk.demo" },
    update: { name: "Arif Rahman", role: Role.CUSTOMER, isDemo: true, passwordHash: customerHash },
    create: {
      email: "customer@kovadesk.demo",
      name: "Arif Rahman",
      role: Role.CUSTOMER,
      locale: Locale.en,
      isDemo: true,
      passwordHash: customerHash,
    },
  });

  const demoAdmin = await prisma.user.upsert({
    where: { email: "admin@kovadesk.demo" },
    update: { name: "KovaDesk Demo Admin", role: Role.ADMIN, isDemo: true, passwordHash: adminHash },
    create: {
      email: "admin@kovadesk.demo",
      name: "KovaDesk Demo Admin",
      role: Role.ADMIN,
      locale: Locale.en,
      isDemo: true,
      passwordHash: adminHash,
    },
  });

  // Saved Address for Demo Customer (idempotent check)
  const existingAddr = await prisma.address.findFirst({
    where: { userId: demoCustomer.id, label: "Home Studio" },
  });
  if (!existingAddr) {
    await prisma.address.create({
      data: {
        userId: demoCustomer.id,
        label: "Home Studio",
        recipientName: "Arif Rahman",
        phone: "+8801700000000",
        line1: "House 14, Road 7, Banani",
        city: "Dhaka",
        postalCode: "1213",
        country: "BD",
        isDefault: true,
      },
    });
  }

  // 2. Coupons
  for (const c of SEED_COUPONS) {
    await prisma.coupon.upsert({
      where: { code: c.code },
      update: {
        description: c.description,
        discountType: c.discountType,
        value: c.value,
        minSpendUsd: c.minSpendUsd ?? null,
        minSpendBdt: c.minSpendBdt ?? null,
        maxUses: c.maxUses ?? null,
        isActive: true,
      },
      create: {
        code: c.code,
        description: c.description,
        discountType: c.discountType,
        value: c.value,
        minSpendUsd: c.minSpendUsd ?? null,
        minSpendBdt: c.minSpendBdt ?? null,
        maxUses: c.maxUses ?? null,
        isActive: true,
      },
    });
  }

  // 3. 24 Products, Variants & Verified Reviews
  const skuToVariantId = new Map<string, string>();
  const now = Date.now();

  for (const p of SEED_PRODUCTS) {
    const product = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {
        titleEn: p.titleEn,
        titleBn: p.titleBn,
        descEn: p.descEn,
        descBn: p.descBn,
        category: p.category,
        basePriceUsd: p.basePriceUsd,
        basePriceBdt: p.basePriceBdt,
        specsJson: p.specsJson,
        hasTurntable360: Boolean(p.hasTurntable360),
        media360Urls: p.media360Urls ?? [],
        galleryUrls: p.galleryUrls,
        altTextEn: p.altTextEn,
        altTextBn: p.altTextBn,
        tags: p.tags,
        isFeatured: Boolean(p.isFeatured),
        isActive: true,
      },
      create: {
        slug: p.slug,
        titleEn: p.titleEn,
        titleBn: p.titleBn,
        descEn: p.descEn,
        descBn: p.descBn,
        category: p.category,
        basePriceUsd: p.basePriceUsd,
        basePriceBdt: p.basePriceBdt,
        specsJson: p.specsJson,
        hasTurntable360: Boolean(p.hasTurntable360),
        media360Urls: p.media360Urls ?? [],
        galleryUrls: p.galleryUrls,
        altTextEn: p.altTextEn,
        altTextBn: p.altTextBn,
        tags: p.tags,
        isFeatured: Boolean(p.isFeatured),
        isActive: true,
      },
    });

    for (const v of p.variants) {
      const restockEta =
        typeof v.restockEtaDays === "number"
          ? new Date(now + v.restockEtaDays * 24 * 60 * 60 * 1000)
          : null;

      const variant = await prisma.productVariant.upsert({
        where: { sku: v.sku },
        update: {
          productId: product.id,
          colorName: v.colorName,
          colorHex: v.colorHex,
          finish: v.finish,
          stockQty: v.stockQty,
          priceDeltaUsd: v.priceDeltaUsd,
          priceDeltaBdt: v.priceDeltaBdt,
          restockEta,
          imageUrl: v.imageUrl,
          isActive: true,
        },
        create: {
          productId: product.id,
          sku: v.sku,
          colorName: v.colorName,
          colorHex: v.colorHex,
          finish: v.finish,
          stockQty: v.stockQty,
          priceDeltaUsd: v.priceDeltaUsd,
          priceDeltaBdt: v.priceDeltaBdt,
          restockEta,
          imageUrl: v.imageUrl,
          isActive: true,
        },
      });
      skuToVariantId.set(v.sku, variant.id);
    }

    // Seed verified reviews idempotently (by productId + title)
    for (const r of p.reviews) {
      const exists = await prisma.review.findFirst({
        where: { productId: product.id, title: r.title },
      });
      if (!exists) {
        await prisma.review.create({
          data: {
            productId: product.id,
            userId: demoCustomer.id,
            rating: r.rating,
            title: r.title,
            comment: r.comment,
            isVerified: true,
          },
        });
      }
    }
  }

  // 4. Curated Setup Presets (Bundles)
  for (const preset of SEED_PRESETS) {
    const variantIds = preset.variantSkus
      .map((sku) => skuToVariantId.get(sku))
      .filter((id): id is string => Boolean(id));

    await prisma.setupPreset.upsert({
      where: { slug: preset.slug },
      update: {
        titleEn: preset.titleEn,
        titleBn: preset.titleBn,
        descEn: preset.descEn,
        descBn: preset.descBn,
        bundleDiscountPct: preset.bundleDiscountPct,
        variantIds,
        heroImageUrl: preset.heroImageUrl,
        sortOrder: preset.sortOrder,
        isActive: true,
      },
      create: {
        slug: preset.slug,
        titleEn: preset.titleEn,
        titleBn: preset.titleBn,
        descEn: preset.descEn,
        descBn: preset.descBn,
        bundleDiscountPct: preset.bundleDiscountPct,
        variantIds,
        heroImageUrl: preset.heroImageUrl,
        sortOrder: preset.sortOrder,
        isActive: true,
      },
    });
  }

  // 5. Sample Delivered Order for Demo Customer (with frozen snapshot + timeline)
  const kbVariantId = skuToVariantId.get("KVD-KB75-OBS");
  const lightVariantId = skuToVariantId.get("KVD-LBAR-OBS");
  if (kbVariantId && lightVariantId) {
    const existingOrder = await prisma.order.findUnique({
      where: { orderNumber: "KVD-2026-1001" },
    });

    if (!existingOrder) {
      const order = await prisma.order.create({
        data: {
          orderNumber: "KVD-2026-1001",
          userId: demoCustomer.id,
          customerEmail: demoCustomer.email,
          status: OrderStatus.DELIVERED,
          gateway: PaymentGateway.SSLCOMMERZ,
          currency: Currency.BDT,
          exchangeRate: 120,
          subtotalAmount: 31700,
          bundleDiscountAmt: 0,
          discountAmount: 3170,
          shippingAmount: 0,
          totalAmount: 28530,
          couponCodeSnapshot: "WELCOME10",
          giftNote: "Late-night studio upgrade.",
          paymentRef: "SSLC-DEMO-1001",
          shippingJson: {
            recipientName: "Arif Rahman",
            phone: "+8801700000000",
            line1: "House 14, Road 7, Banani",
            city: "Dhaka",
            postalCode: "1213",
            country: "BD",
          },
          paidAt: new Date(now - 5 * 24 * 60 * 60 * 1000),
          items: {
            create: [
              {
                variantId: kbVariantId,
                skuSnapshot: "KVD-KB75-OBS",
                titleSnapshotEn: "Monolith 75 Silent Mechanical Keyboard",
                titleSnapshotBn: "মনোলিথ ৭৫ সাইলেন্ট মেকানিক্যাল কিবোর্ড",
                colorSnapshot: "Obsidian Black",
                finishSnapshot: "anodized",
                unitPrice: 19900,
                quantity: 1,
                lineTotal: 19900,
              },
              {
                variantId: lightVariantId,
                skuSnapshot: "KVD-LBAR-OBS",
                titleSnapshotEn: "Halo Asymmetric Monitor Light Bar",
                titleSnapshotBn: "হ্যালো অ্যাসিমেট্রিক মনিটর লাইট বার",
                colorSnapshot: "Obsidian Matte",
                finishSnapshot: "anodized",
                unitPrice: 11800,
                quantity: 1,
                lineTotal: 11800,
              },
            ],
          },
          statusHistory: {
            create: [
              {
                fromStatus: null,
                toStatus: OrderStatus.PENDING,
                note: "Order created via checkout",
                createdAt: new Date(now - 5 * 24 * 60 * 60 * 1000 - 300_000),
              },
              {
                fromStatus: OrderStatus.PENDING,
                toStatus: OrderStatus.PAID,
                note: "Verified via SSLCommerz sandbox IPN",
                createdAt: new Date(now - 5 * 24 * 60 * 60 * 1000),
              },
              {
                fromStatus: OrderStatus.PAID,
                toStatus: OrderStatus.PACKED,
                note: "Quality checked and sealed",
                changedByUserId: demoAdmin.id,
                createdAt: new Date(now - 4 * 24 * 60 * 60 * 1000),
              },
              {
                fromStatus: OrderStatus.PACKED,
                toStatus: OrderStatus.SHIPPED,
                note: "Dispatched via Dhaka Express Courier",
                changedByUserId: demoAdmin.id,
                createdAt: new Date(now - 3 * 24 * 60 * 60 * 1000),
              },
              {
                fromStatus: OrderStatus.SHIPPED,
                toStatus: OrderStatus.DELIVERED,
                note: "Signed by recipient",
                changedByUserId: demoAdmin.id,
                createdAt: new Date(now - 2 * 24 * 60 * 60 * 1000),
              },
            ],
          },
        },
      });
      console.log(`Seeded sample order ${order.orderNumber}`);
    }
  }

  console.log(
    `Done! Seeded ${SEED_PRODUCTS.length} products, ${SEED_PRESETS.length} presets, ${SEED_COUPONS.length} coupons, and 2 demo users.`,
  );
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
