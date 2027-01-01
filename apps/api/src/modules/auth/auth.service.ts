import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { Locale, Role, User } from "@prisma/client";
import bcrypt from "bcryptjs";
import type { AuthenticatedUser, EnvConfig } from "../../common";
import { AuditService } from "../audit/audit.module";
import { PrismaService } from "../prisma/prisma.service";
import { DemoLoginDto, LoginDto, RegisterDto } from "./dto/auth.dto";
import { GoogleOAuthProfile } from "./strategies/google.strategy";
import { JwtPayload } from "./strategies/jwt.strategy";

export interface AuthTokenResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthenticatedUser;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<EnvConfig, true>,
    private readonly audit: AuditService,
  ) {}

  isGoogleOAuthConfigured(): boolean {
    const id = this.config.get("GOOGLE_CLIENT_ID", { infer: true });
    const secret = this.config.get("GOOGLE_CLIENT_SECRET", { infer: true });
    return Boolean(id && secret);
  }

  async register(dto: RegisterDto, guestToken?: string): Promise<AuthTokenResponse> {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException({
        code: "EMAIL_IN_USE",
        message: "An account with this email already exists.",
      });
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        name: dto.name.trim(),
        role: Role.CUSTOMER,
        locale: dto.locale ?? Locale.en,
        isDemo: false,
      },
    });

    if (guestToken) {
      await this.mergeGuestCart(guestToken, user.id);
    }

    return this.issueTokens(user);
  }

  async login(dto: LoginDto, guestToken?: string): Promise<AuthTokenResponse> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException({
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password.",
      });
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException({
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password.",
      });
    }

    if (guestToken) {
      await this.mergeGuestCart(guestToken, user.id);
    }

    return this.issueTokens(user);
  }

  async demoLogin(dto: DemoLoginDto, guestToken?: string): Promise<AuthTokenResponse> {
    const targetEmail =
      dto.role === Role.ADMIN ? "admin@kovadesk.demo" : "customer@kovadesk.demo";

    const user = await this.prisma.user.findUnique({ where: { email: targetEmail } });
    if (!user) {
      throw new NotFoundException({
        code: "DEMO_ACCOUNT_MISSING",
        message: "Demo account not found. Please run database seed first.",
      });
    }

    if (guestToken && user.role === Role.CUSTOMER) {
      await this.mergeGuestCart(guestToken, user.id);
    }

    await this.audit.log({
      actorUserId: user.id,
      actorIsDemo: user.isDemo,
      action: "DEMO_LOGIN",
      entityType: "USER",
      entityId: user.id,
      metadata: { role: user.role },
    });

    return this.issueTokens(user);
  }

  async handleGoogleLogin(
    profile: GoogleOAuthProfile,
    guestToken?: string,
  ): Promise<AuthTokenResponse> {
    const user = await this.prisma.user.upsert({
      where: { email: profile.email },
      update: { googleId: profile.googleId },
      create: {
        email: profile.email,
        googleId: profile.googleId,
        name: profile.name,
        role: Role.CUSTOMER,
        locale: Locale.en,
        isDemo: false,
      },
    });

    if (guestToken) {
      await this.mergeGuestCart(guestToken, user.id);
    }

    return this.issueTokens(user);
  }

  async refresh(refreshToken?: string): Promise<AuthTokenResponse> {
    if (!refreshToken) {
      throw new UnauthorizedException({
        code: "MISSING_REFRESH_TOKEN",
        message: "Refresh token is required.",
      });
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.config.get("JWT_REFRESH_SECRET", { infer: true }),
      });
    } catch {
      throw new UnauthorizedException({
        code: "INVALID_REFRESH_TOKEN",
        message: "Refresh token is invalid or expired.",
      });
    }

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.refreshToken) {
      throw new UnauthorizedException({
        code: "SESSION_REVOKED",
        message: "Session has been revoked.",
      });
    }

    const matches = await bcrypt.compare(refreshToken, user.refreshToken);
    if (!matches) {
      throw new UnauthorizedException({
        code: "TOKEN_REUSE_DETECTED",
        message: "Refresh token mismatch; please sign in again.",
      });
    }

    return this.issueTokens(user);
  }

  async logout(userId: string): Promise<{ ok: true }> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshToken: null },
    });
    return { ok: true };
  }

  async getProfile(userId: string): Promise<AuthenticatedUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, role: true, locale: true, isDemo: true },
    });
    if (!user) {
      throw new BadRequestException({ code: "USER_NOT_FOUND", message: "User not found." });
    }
    return user;
  }

  private async issueTokens(user: User): Promise<AuthTokenResponse> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      isDemo: user.isDemo,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(payload, {
        secret: this.config.get("JWT_SECRET", { infer: true }),
        expiresIn: "15m",
      }),
      this.jwt.signAsync(payload, {
        secret: this.config.get("JWT_REFRESH_SECRET", { infer: true }),
        expiresIn: "7d",
      }),
    ]);

    const hashedRefresh = await bcrypt.hash(refreshToken, 10);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { refreshToken: hashedRefresh },
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        locale: user.locale,
        isDemo: user.isDemo,
      },
    };
  }

  private async mergeGuestCart(guestToken: string, userId: string): Promise<void> {
    const guestCart = await this.prisma.cart.findUnique({
      where: { guestToken },
      include: { items: true },
    });

    if (!guestCart || guestCart.items.length === 0) {
      return;
    }

    await this.prisma.$transaction(async (tx) => {
      const userCart = await tx.cart.upsert({
        where: { userId },
        update: {},
        create: { userId, couponCode: guestCart.couponCode },
      });

      for (const item of guestCart.items) {
        const existing = await tx.cartItem.findUnique({
          where: { cartId_variantId: { cartId: userCart.id, variantId: item.variantId } },
        });
        if (existing) {
          await tx.cartItem.update({
            where: { id: existing.id },
            data: { quantity: existing.quantity + item.quantity },
          });
        } else {
          await tx.cartItem.create({
            data: {
              cartId: userCart.id,
              variantId: item.variantId,
              quantity: item.quantity,
            },
          });
        }
      }

      if (!userCart.couponCode && guestCart.couponCode) {
        await tx.cart.update({
          where: { id: userCart.id },
          data: { couponCode: guestCart.couponCode },
        });
      }

      await tx.cart.delete({ where: { id: guestCart.id } });
    });
  }
}
