import { ApiProperty } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { ArrayMinSize, IsArray, IsInt, IsString, Max, Min, MinLength } from "class-validator";

export class AddCartItemDto {
  @ApiProperty({ description: "ProductVariant UUID" })
  @IsString()
  variantId: string;

  @ApiProperty({ minimum: 1, maximum: 20, default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  quantity: number = 1;
}

export class UpdateCartItemDto {
  @ApiProperty({ minimum: 0, maximum: 20 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(20)
  quantity: number;
}

export class ApplyCouponDto {
  @ApiProperty({ example: "WELCOME10" })
  @IsString()
  @MinLength(2)
  code: string;
}

export class EvaluateCompatibilityDto {
  @ApiProperty({ type: [String], description: "Variant IDs to evaluate in Desk Builder" })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  variantIds: string[];
}
