import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsOptional, IsString, MinLength } from "class-validator";

export class CreateAddressDto {
  @ApiProperty({ example: "Home Studio" })
  @IsString()
  @MinLength(1)
  label: string;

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

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class UpdateAddressDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  label?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  recipientName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  line1?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  line2?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  postalCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  country?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
