import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { OrderStatus } from "@prisma/client";
import { Type } from "class-transformer";
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from "class-validator";

export class ShippingAddressInputDto {
  @ApiProperty({ example: "Arif Rahman" })
  @IsString()
  @MinLength(2)
  recipientName: string;

  @ApiProperty({ example: "+8801700000000" })
  @IsString()
  @MinLength(6)
  phone: string;

  @ApiProperty({ example: "House 14, Road 7, Banani" })
  @IsString()
  @MinLength(4)
  line1: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  line2?: string;

  @ApiProperty({ example: "Dhaka" })
  @IsString()
  @MinLength(2)
  city: string;

  @ApiProperty({ example: "1213" })
  @IsString()
  @MinLength(2)
  postalCode: string;

  @ApiPropertyOptional({ default: "BD" })
  @IsOptional()
  @IsString()
  country?: string;
}

export class CreateCheckoutDto {
  @ApiPropertyOptional({ description: "Email for order receipt (defaults to logged-in user email)" })
  @IsOptional()
  @IsEmail()
  customerEmail?: string;

  @ApiPropertyOptional({ description: "Saved Address ID to use for shipping" })
  @IsOptional()
  @IsString()
  addressId?: string;

  @ApiPropertyOptional({ type: ShippingAddressInputDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ShippingAddressInputDto)
  shippingAddress?: ShippingAddressInputDto;

  @ApiPropertyOptional({
    example: "Minimalist studio gift — please include setup care card.",
    maxLength: 280,
  })
  @IsOptional()
  @IsString()
  @MaxLength(280)
  giftNote?: string;
}

export class LookupOrderDto {
  @ApiProperty({ example: "KVD-2026-1001" })
  @IsString()
  @MinLength(4)
  orderNumber: string;

  @ApiProperty({ example: "customer@kovadesk.demo" })
  @IsEmail()
  email: string;
}

export class UpdateOrderStatusDto {
  @ApiProperty({ enum: OrderStatus })
  @IsEnum(OrderStatus)
  status: OrderStatus;

  @ApiPropertyOptional({ example: "Dispatched via Dhaka Express Courier" })
  @IsOptional()
  @IsString()
  @MaxLength(240)
  note?: string;
}
