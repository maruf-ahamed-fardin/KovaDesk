-- KovaDesk v2 Initial Migration
-- Enables pgvector, creates relational + vector(768) + tsvector tables,
-- HNSW + GIN indexes, automatic tsvector trigger, and Reciprocal Rank Fusion (RRF) search helper.

CREATE EXTENSION IF NOT EXISTS vector;

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('CUSTOMER', 'ADMIN');
CREATE TYPE "Locale" AS ENUM ('en', 'bn');
CREATE TYPE "Currency" AS ENUM ('USD', 'BDT');
CREATE TYPE "ProductCategory" AS ENUM ('DESKS_AND_ARMS', 'TASK_LIGHTING', 'MECHANICAL_GEAR', 'DOCKS_AND_POWER');
CREATE TYPE "CouponType" AS ENUM ('PERCENT', 'FIXED_USD', 'FIXED_BDT');
CREATE TYPE "OrderStatus" AS ENUM ('PENDING', 'PAID', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'EXPIRED');
CREATE TYPE "PaymentGateway" AS ENUM ('STRIPE', 'SSLCOMMERZ');
CREATE TYPE "WebhookStatus" AS ENUM ('PROCESSED', 'IGNORED', 'FAILED');
CREATE TYPE "AlertType" AS ENUM ('RESTOCK', 'PRICE_DROP');
CREATE TYPE "AiMessageRole" AS ENUM ('USER', 'ASSISTANT', 'TOOL');
CREATE TYPE "AiStatus" AS ENUM ('OK', 'ERROR', 'BLOCKED');
CREATE TYPE "DetectedLang" AS ENUM ('en', 'bn', 'banglish');

-- CreateTable: User
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT,
    "googleId" TEXT,
    "name" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'CUSTOMER',
    "locale" "Locale" NOT NULL DEFAULT 'en',
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "refreshToken" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable: Address
CREATE TABLE "Address" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "recipientName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "line1" TEXT NOT NULL,
    "line2" TEXT,
    "city" TEXT NOT NULL,
    "postalCode" TEXT NOT NULL,
    "country" TEXT NOT NULL DEFAULT 'BD',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Address_pkey" PRIMARY KEY ("id")
);

-- CreateTable: Product
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "titleBn" TEXT NOT NULL,
    "descEn" TEXT NOT NULL,
    "descBn" TEXT NOT NULL,
    "category" "ProductCategory" NOT NULL,
    "basePriceUsd" DECIMAL(10,2) NOT NULL,
    "basePriceBdt" DECIMAL(12,2) NOT NULL,
    "specsJson" JSONB NOT NULL,
    "media360Urls" JSONB NOT NULL DEFAULT '[]',
    "galleryUrls" JSONB NOT NULL DEFAULT '[]',
    "hasTurntable360" BOOLEAN NOT NULL DEFAULT false,
    "altTextEn" TEXT NOT NULL,
    "altTextBn" TEXT NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "reviewSummaryJson" JSONB,
    "embedding" vector(768),
    "searchTsv" tsvector,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable: ProductVariant
CREATE TABLE "ProductVariant" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "colorName" TEXT NOT NULL,
    "colorHex" TEXT NOT NULL DEFAULT '#0F172A',
    "finish" TEXT NOT NULL,
    "stockQty" INTEGER NOT NULL DEFAULT 0,
    "reservedQty" INTEGER NOT NULL DEFAULT 0,
    "priceDeltaUsd" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "priceDeltaBdt" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "restockEta" TIMESTAMP(3),
    "imageUrl" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProductVariant_pkey" PRIMARY KEY ("id")
);

-- CreateTable: SetupPreset
CREATE TABLE "SetupPreset" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "titleBn" TEXT NOT NULL,
    "descEn" TEXT NOT NULL,
    "descBn" TEXT NOT NULL,
    "bundleDiscountPct" INTEGER NOT NULL DEFAULT 10,
    "variantIds" TEXT[],
    "heroImageUrl" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SetupPreset_pkey" PRIMARY KEY ("id")
);

-- CreateTable: Coupon
CREATE TABLE "Coupon" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "discountType" "CouponType" NOT NULL,
    "value" DECIMAL(12,2) NOT NULL,
    "minSpendUsd" DECIMAL(10,2),
    "minSpendBdt" DECIMAL(12,2),
    "maxUses" INTEGER,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Coupon_pkey" PRIMARY KEY ("id")
);

-- CreateTable: Cart
CREATE TABLE "Cart" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "guestToken" TEXT,
    "couponCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Cart_pkey" PRIMARY KEY ("id")
);

-- CreateTable: CartItem
CREATE TABLE "CartItem" (
    "id" TEXT NOT NULL,
    "cartId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CartItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable: WishlistItem
CREATE TABLE "WishlistItem" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WishlistItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable: Order
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "userId" TEXT,
    "customerEmail" TEXT NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "gateway" "PaymentGateway" NOT NULL,
    "currency" "Currency" NOT NULL,
    "exchangeRate" DECIMAL(10,4) NOT NULL,
    "subtotalAmount" DECIMAL(12,2) NOT NULL,
    "discountAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "bundleDiscountAmt" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "shippingAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(12,2) NOT NULL,
    "couponCodeSnapshot" TEXT,
    "giftNote" TEXT,
    "shippingJson" JSONB NOT NULL,
    "paymentRef" TEXT,
    "invoiceUrl" TEXT,
    "expiresAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable: OrderItem
CREATE TABLE "OrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "skuSnapshot" TEXT NOT NULL,
    "titleSnapshotEn" TEXT NOT NULL,
    "titleSnapshotBn" TEXT NOT NULL,
    "colorSnapshot" TEXT NOT NULL,
    "finishSnapshot" TEXT NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "lineTotal" DECIMAL(12,2) NOT NULL,
    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable: OrderStatusHistory
CREATE TABLE "OrderStatusHistory" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "fromStatus" "OrderStatus",
    "toStatus" "OrderStatus" NOT NULL,
    "note" TEXT,
    "changedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OrderStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable: WebhookEvent
CREATE TABLE "WebhookEvent" (
    "id" TEXT NOT NULL,
    "gateway" "PaymentGateway" NOT NULL,
    "externalEventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "payloadHash" TEXT NOT NULL,
    "status" "WebhookStatus" NOT NULL DEFAULT 'PROCESSED',
    "errorMessage" TEXT,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable: Review
CREATE TABLE "Review" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "title" TEXT,
    "comment" TEXT NOT NULL,
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateTable: StockAlert
CREATE TABLE "StockAlert" (
    "id" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "type" "AlertType" NOT NULL DEFAULT 'RESTOCK',
    "targetPrice" DECIMAL(12,2),
    "currency" "Currency" NOT NULL DEFAULT 'BDT',
    "notifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StockAlert_pkey" PRIMARY KEY ("id")
);

-- CreateTable: AiSession
CREATE TABLE "AiSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "guestToken" TEXT,
    "locale" "Locale" NOT NULL DEFAULT 'en',
    "title" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AiSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable: AiMessage
CREATE TABLE "AiMessage" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "role" "AiMessageRole" NOT NULL,
    "content" TEXT NOT NULL,
    "toolName" TEXT,
    "uiCardsJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable: AiTelemetryLog
CREATE TABLE "AiTelemetryLog" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT,
    "endpoint" TEXT NOT NULL,
    "locale" "Locale" NOT NULL DEFAULT 'en',
    "detectedLang" "DetectedLang" NOT NULL DEFAULT 'en',
    "queryText" TEXT,
    "toolsCalled" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "resultCount" INTEGER NOT NULL DEFAULT 0,
    "ttftMs" INTEGER,
    "totalLatencyMs" INTEGER NOT NULL DEFAULT 0,
    "promptTokens" INTEGER NOT NULL DEFAULT 0,
    "completionTokens" INTEGER NOT NULL DEFAULT 0,
    "estimatedCostUsd" DECIMAL(10,6) NOT NULL DEFAULT 0,
    "status" "AiStatus" NOT NULL DEFAULT 'OK',
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiTelemetryLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable: AuditLog
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorUserId" TEXT,
    "actorIsDemo" BOOLEAN NOT NULL DEFAULT false,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "metadataJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- Unique Indexes
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");
CREATE UNIQUE INDEX "Product_slug_key" ON "Product"("slug");
CREATE UNIQUE INDEX "ProductVariant_sku_key" ON "ProductVariant"("sku");
CREATE UNIQUE INDEX "SetupPreset_slug_key" ON "SetupPreset"("slug");
CREATE UNIQUE INDEX "Coupon_code_key" ON "Coupon"("code");
CREATE UNIQUE INDEX "Cart_userId_key" ON "Cart"("userId");
CREATE UNIQUE INDEX "Cart_guestToken_key" ON "Cart"("guestToken");
CREATE UNIQUE INDEX "CartItem_cartId_variantId_key" ON "CartItem"("cartId", "variantId");
CREATE UNIQUE INDEX "WishlistItem_userId_productId_key" ON "WishlistItem"("userId", "productId");
CREATE UNIQUE INDEX "Order_orderNumber_key" ON "Order"("orderNumber");
CREATE UNIQUE INDEX "Order_paymentRef_key" ON "Order"("paymentRef");
CREATE UNIQUE INDEX "WebhookEvent_gateway_externalEventId_key" ON "WebhookEvent"("gateway", "externalEventId");

-- Secondary Indexes
CREATE INDEX "User_role_idx" ON "User"("role");
CREATE INDEX "User_isDemo_idx" ON "User"("isDemo");
CREATE INDEX "Address_userId_idx" ON "Address"("userId");
CREATE INDEX "Product_category_isActive_idx" ON "Product"("category", "isActive");
CREATE INDEX "Product_isFeatured_idx" ON "Product"("isFeatured");
CREATE INDEX "ProductVariant_productId_idx" ON "ProductVariant"("productId");
CREATE INDEX "ProductVariant_stockQty_idx" ON "ProductVariant"("stockQty");
CREATE INDEX "Coupon_isActive_expiresAt_idx" ON "Coupon"("isActive", "expiresAt");
CREATE INDEX "CartItem_variantId_idx" ON "CartItem"("variantId");
CREATE INDEX "WishlistItem_productId_idx" ON "WishlistItem"("productId");
CREATE INDEX "Order_userId_status_idx" ON "Order"("userId", "status");
CREATE INDEX "Order_customerEmail_orderNumber_idx" ON "Order"("customerEmail", "orderNumber");
CREATE INDEX "Order_status_expiresAt_idx" ON "Order"("status", "expiresAt");
CREATE INDEX "OrderItem_orderId_idx" ON "OrderItem"("orderId");
CREATE INDEX "OrderItem_variantId_idx" ON "OrderItem"("variantId");
CREATE INDEX "OrderStatusHistory_orderId_createdAt_idx" ON "OrderStatusHistory"("orderId", "createdAt");
CREATE INDEX "WebhookEvent_gateway_processedAt_idx" ON "WebhookEvent"("gateway", "processedAt");
CREATE INDEX "Review_productId_isVerified_idx" ON "Review"("productId", "isVerified");
CREATE INDEX "Review_userId_idx" ON "Review"("userId");
CREATE INDEX "StockAlert_variantId_type_notifiedAt_idx" ON "StockAlert"("variantId", "type", "notifiedAt");
CREATE INDEX "StockAlert_email_idx" ON "StockAlert"("email");
CREATE INDEX "AiSession_userId_updatedAt_idx" ON "AiSession"("userId", "updatedAt");
CREATE INDEX "AiSession_guestToken_updatedAt_idx" ON "AiSession"("guestToken", "updatedAt");
CREATE INDEX "AiMessage_sessionId_createdAt_idx" ON "AiMessage"("sessionId", "createdAt");
CREATE INDEX "AiTelemetryLog_endpoint_createdAt_idx" ON "AiTelemetryLog"("endpoint", "createdAt");
CREATE INDEX "AiTelemetryLog_detectedLang_createdAt_idx" ON "AiTelemetryLog"("detectedLang", "createdAt");
CREATE INDEX "AiTelemetryLog_resultCount_createdAt_idx" ON "AiTelemetryLog"("resultCount", "createdAt");
CREATE INDEX "AuditLog_actorUserId_createdAt_idx" ON "AuditLog"("actorUserId", "createdAt");
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");

-- Foreign Keys
ALTER TABLE "Address" ADD CONSTRAINT "Address_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Cart" ADD CONSTRAINT "Cart_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CartItem" ADD CONSTRAINT "CartItem_cartId_fkey" FOREIGN KEY ("cartId") REFERENCES "Cart"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CartItem" ADD CONSTRAINT "CartItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Order" ADD CONSTRAINT "Order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OrderStatusHistory" ADD CONSTRAINT "OrderStatusHistory_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderStatusHistory" ADD CONSTRAINT "OrderStatusHistory_changedByUserId_fkey" FOREIGN KEY ("changedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Review" ADD CONSTRAINT "Review_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Review" ADD CONSTRAINT "Review_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StockAlert" ADD CONSTRAINT "StockAlert_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiSession" ADD CONSTRAINT "AiSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AiMessage" ADD CONSTRAINT "AiMessage_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AiSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiTelemetryLog" ADD CONSTRAINT "AiTelemetryLog_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AiSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ==========================================
-- Vector (HNSW) & Full-Text (GIN) Indexes
-- ==========================================

-- HNSW index for fast cosine similarity search on 768-dim Gemini embeddings
CREATE INDEX "Product_embedding_hnsw_idx"
  ON "Product" USING hnsw ("embedding" vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- GIN index for fast keyword search (EN + BN + romanized Banglish tokens)
CREATE INDEX "Product_searchTsv_gin_idx"
  ON "Product" USING gin ("searchTsv");

-- Trigger function keeping searchTsv synchronized on insert/update
-- Uses 'simple' dictionary so Bengali script and Banglish keywords stay intact.
CREATE OR REPLACE FUNCTION kovadesk_update_product_tsv() RETURNS trigger AS $$
BEGIN
  NEW."searchTsv" :=
    setweight(to_tsvector('simple', coalesce(NEW."titleEn", '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(NEW."titleBn", '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(array_to_string(NEW."tags", ' '), '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(NEW."descEn", '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(NEW."descBn", '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(NEW."slug", '')), 'B');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_product_search_tsv
  BEFORE INSERT OR UPDATE OF "titleEn", "titleBn", "descEn", "descBn", "tags", "slug"
  ON "Product"
  FOR EACH ROW
  EXECUTE FUNCTION kovadesk_update_product_tsv();

-- ==========================================
-- Hybrid Search Helper: Reciprocal Rank Fusion (RRF)
-- Combines pgvector cosine rank + PostgreSQL tsvector rank
-- ==========================================
CREATE OR REPLACE FUNCTION search_products_rrf(
  query_text TEXT,
  query_embedding vector(768) DEFAULT NULL,
  match_limit INT DEFAULT 12,
  rrf_k INT DEFAULT 60
)
RETURNS TABLE (
  product_id TEXT,
  slug TEXT,
  rrf_score DOUBLE PRECISION,
  vector_rank INT,
  text_rank INT
) AS $$
WITH text_matches AS (
  SELECT
    p."id",
    p."slug",
    ROW_NUMBER() OVER (
      ORDER BY ts_rank_cd(p."searchTsv", websearch_to_tsquery('simple', query_text)) DESC
    )::INT AS rank_ix
  FROM "Product" p
  WHERE p."isActive" = true
    AND query_text IS NOT NULL
    AND length(trim(query_text)) > 0
    AND p."searchTsv" @@ websearch_to_tsquery('simple', query_text)
  LIMIT 50
),
vector_matches AS (
  SELECT
    p."id",
    p."slug",
    ROW_NUMBER() OVER (
      ORDER BY p."embedding" <=> query_embedding
    )::INT AS rank_ix
  FROM "Product" p
  WHERE p."isActive" = true
    AND query_embedding IS NOT NULL
    AND p."embedding" IS NOT NULL
  ORDER BY p."embedding" <=> query_embedding
  LIMIT 50
),
fused AS (
  SELECT
    COALESCE(v."id", t."id") AS id,
    COALESCE(v."slug", t."slug") AS slug,
    (COALESCE(1.0 / (rrf_k + v.rank_ix), 0.0) + COALESCE(1.0 / (rrf_k + t.rank_ix), 0.0)) AS score,
    v.rank_ix AS v_rank,
    t.rank_ix AS t_rank
  FROM vector_matches v
  FULL OUTER JOIN text_matches t ON v."id" = t."id"
)
SELECT
  f.id AS product_id,
  f.slug,
  f.score AS rrf_score,
  f.v_rank AS vector_rank,
  f.t_rank AS text_rank
FROM fused f
ORDER BY f.score DESC
LIMIT match_limit;
$$ LANGUAGE sql STABLE;
