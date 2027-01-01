import { GoogleGenAI } from "@google/genai";
import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { EnvConfig } from "../../common";

export const GEMINI_CHAT_MODEL = "gemini-2.5-flash";
export const GEMINI_EMBEDDING_MODEL = "gemini-embedding-001";
export const EMBEDDING_DIMENSIONS = 768;

@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);
  private readonly client: GoogleGenAI | null;

  constructor(private readonly config: ConfigService<EnvConfig, true>) {
    const apiKey = this.config.get("GEMINI_API_KEY", { infer: true });
    this.client = apiKey ? new GoogleGenAI({ apiKey }) : null;
  }

  isConfigured(): boolean {
    return this.client !== null;
  }

  getClient(): GoogleGenAI | null {
    return this.client;
  }

  estimateCostUsd(promptTokens: number, completionTokens: number): number {
    // Gemini 2.5 Flash indicative blended pricing ($0.15/1M input, $0.60/1M output)
    const inputCost = (promptTokens / 1_000_000) * 0.15;
    const outputCost = (completionTokens / 1_000_000) * 0.6;
    return Number((inputCost + outputCost).toFixed(6));
  }

  async embedText768(text: string): Promise<number[] | null> {
    if (!this.client) return null;
    try {
      const response = await this.client.models.embedContent({
        model: GEMINI_EMBEDDING_MODEL,
        contents: text,
        config: { outputDimensionality: EMBEDDING_DIMENSIONS },
      });
      const values = response.embeddings?.[0]?.values;
      if (!values || values.length !== EMBEDDING_DIMENSIONS) {
        return null;
      }
      return values;
    } catch (err) {
      this.logger.warn(
        `Gemini embedContent skipped: ${err instanceof Error ? err.message : String(err)}`,
      );
      return null;
    }
  }

  async generateJson<T>(
    prompt: string,
    inlineImage?: { mimeType: string; base64: string },
  ): Promise<{ data: T | null; promptTokens: number; completionTokens: number }> {
    if (!this.client) {
      return { data: null, promptTokens: 0, completionTokens: 0 };
    }

    const parts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [{ text: prompt }];

    if (inlineImage) {
      parts.push({
        inlineData: {
          mimeType: inlineImage.mimeType,
          data: inlineImage.base64,
        },
      });
    }

    const response = await this.client.models.generateContent({
      model: GEMINI_CHAT_MODEL,
      contents: [{ role: "user", parts }],
      config: {
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    });

    const rawText = response.text ?? "";
    const usage = response.usageMetadata;
    const promptTokens = usage?.promptTokenCount ?? 0;
    const completionTokens = usage?.candidatesTokenCount ?? 0;

    try {
      const parsed = JSON.parse(rawText) as T;
      return { data: parsed, promptTokens, completionTokens };
    } catch {
      const fenced = rawText.match(/\{[\s\S]*\}/);
      if (fenced) {
        try {
          return { data: JSON.parse(fenced[0]) as T, promptTokens, completionTokens };
        } catch {
          return { data: null, promptTokens, completionTokens };
        }
      }
      return { data: null, promptTokens, completionTokens };
    }
  }
}
