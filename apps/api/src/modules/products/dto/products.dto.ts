import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Currency, Locale, ProductCategory } from "@prisma/client";
import { Type } from "class-transformer";
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from "class-validator";

export class QueryProductsDto {
  @ApiPropertyOptional({ description: "Search query (EN / BN / Banglish)" })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({ enum: ProductCategory })
  @IsOptional()
  @IsEnum(ProductCategory)
  category?: ProductCategory;

  @ApiPropertyOptional({ description: "Minimum price in selected currency" })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  min?: number;

  @ApiPropertyOptional({ description: "Maximum price in selected currency" })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  max?: number;

  @ApiPropertyOptional({ description: "Color or finish filter substring" })
  @IsOptional()
  @IsString()
  color?: string;

  @ApiPropertyOptional({ description: "Only show products with available stock" })
  @IsOptional()
  @IsString()
  inStock?: string;

  @ApiPropertyOptional({
    enum: ["featured", "price_asc", "price_desc", "newest"],
    default: "featured",
  })
  @IsOptional()
  @IsString()
  sort?: "featured" | "price_asc" | "price_desc" | "newest";

  @ApiPropertyOptional({ enum: Locale, default: Locale.en })
  @IsOptional()
  @IsEnum(Locale)
  locale?: Locale;

  @ApiPropertyOptional({ enum: Currency, default: Currency.USD })
  @IsOptional()
  @IsEnum(Currency)
  currency?: Currency;
}

export class CompareProductsDto {
  @ApiProperty({ description: "Comma-separated product IDs or slugs (2 to 3 items)" })
  @IsString()
  @MinLength(2)
  ids: string;
}

export class CreateProductDto {
  @ApiProperty()
  @IsString()
  slug: string;

  @ApiProperty()
  @IsString()
  titleEn: string;

  @ApiProperty()
  @IsString()
  titleBn: string;

  @ApiProperty()
  @IsString()
  descEn: string;

  @ApiProperty()
  @IsString()
  descBn: string;

  @ApiProperty({ enum: ProductCategory })
  @IsEnum(ProductCategory)
  category: ProductCategory;

  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  basePriceUsd: number;

  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  basePriceBdt: number;

  @ApiProperty()
  @IsObject()
  specsJson: Record<string, unknown>;

  @ApiProperty()
  @IsString()
  altTextEn: string;

  @ApiProperty()
  @IsString()
  altTextBn: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  galleryUrls?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;
}

export class UpdateProductDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  titleEn?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  titleBn?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  descEn?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  descBn?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  basePriceUsd?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  basePriceBdt?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  specsJson?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;
}
