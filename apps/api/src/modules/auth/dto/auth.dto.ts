import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Locale, Role } from "@prisma/client";
import { IsEmail, IsEnum, IsOptional, IsString, MinLength } from "class-validator";

export class RegisterDto {
  @ApiProperty({ example: "sara@studio.dev" })
  @IsEmail()
  email: string;

  @ApiProperty({ example: "StrongPass2026!", minLength: 8 })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiProperty({ example: "Sara Karim" })
  @IsString()
  @MinLength(2)
  name: string;

  @ApiPropertyOptional({ enum: Locale, default: Locale.en })
  @IsOptional()
  @IsEnum(Locale)
  locale?: Locale;
}

export class LoginDto {
  @ApiProperty({ example: "customer@kovadesk.demo" })
  @IsEmail()
  email: string;

  @ApiProperty({ example: "KovaDemoCustomer2026!" })
  @IsString()
  @MinLength(1)
  password: string;
}

export class RefreshTokenDto {
  @ApiPropertyOptional({ description: "Refresh token if not provided via HTTP-only cookie" })
  @IsOptional()
  @IsString()
  refreshToken?: string;
}

export class DemoLoginDto {
  @ApiProperty({ enum: Role, example: Role.CUSTOMER })
  @IsEnum(Role)
  role: Role;
}
