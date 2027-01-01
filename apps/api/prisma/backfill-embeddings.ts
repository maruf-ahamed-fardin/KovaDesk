import "dotenv/config";
import { GoogleGenAI } from "@google/genai";
import { PrismaClient } from "@prisma/client";
import { EMBEDDING_DIMENSIONS, GEMINI_EMBEDDING_MODEL } from "../src/modules/ai/gemini.service";
import { formatVectorSql } from "../src/modules/ai/embeddings.service";

const prisma = new PrismaClient();

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("GEMINI_API_KEY is required to run embedding backfill.");
    process.exit(1);
  }

  const ai = new GoogleGenAI({ apiKey });
  const products = await prisma.product.findMany({ where: { isActive: true } });
  console.log(`Generating ${EMBEDDING_DIMENSIONS}-dim embeddings for ${products.length} SKUs...`);

  let updated = 0;
  for (const p of products) {
    const content = [
      p.titleEn,
      p.titleBn,
      p.category,
      p.descEn,
      p.descBn,
      p.tags.join(" "),
      JSON.stringify(p.specsJson ?? {}),
    ].join("\n");

    const response = await ai.models.embedContent({
      model: GEMINI_EMBEDDING_MODEL,
      contents: content,
      config: { outputDimensionality: EMBEDDING_DIMENSIONS },
    });

    const values = response.embeddings?.[0]?.values;
    if (!values || values.length !== EMBEDDING_DIMENSIONS) {
      console.warn(`Skipped ${p.slug}: unexpected embedding length`);
      continue;
    }

    const literal = formatVectorSql(values);
    await prisma.$executeRaw`
      UPDATE "Product"
      SET "embedding" = ${literal}::vector
      WHERE "id" = ${p.id}
    `;
    updated++;
    console.log(`  [${updated}/${products.length}] ${p.slug}`);
  }

  console.log(`Backfill complete: ${updated}/${products.length} products embedded.`);
}

main()
  .catch((err) => {
    console.error("Backfill failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
