import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Locale } from "@prisma/client";
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export class AssistantChatDto {
  @ApiProperty({ example: "Quiet mechanical keyboard for late night coding under ৳20,000" })
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  message: string;

  @ApiPropertyOptional({ description: "Existing AiSession UUID to continue conversation" })
  @IsOptional()
  @IsString()
  sessionId?: string;

  @ApiPropertyOptional({ enum: Locale, default: Locale.en })
  @IsOptional()
  @IsEnum(Locale)
  locale?: Locale;
}
