import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  ServiceUnavailableException,
  UseGuards,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AuthGuard } from "@nestjs/passport";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { Request, Response } from "express";
import {
  AuthenticatedUser,
  CurrentUser,
  EnvConfig,
  GuestToken,
  JwtAuthGuard,
} from "../../common";
import { AuthService } from "./auth.service";
import { DemoLoginDto, LoginDto, RefreshTokenDto, RegisterDto } from "./dto/auth.dto";
import type { GoogleOAuthProfile } from "./strategies/google.strategy";

const REFRESH_COOKIE = "kovadesk_refresh";

@ApiTags("Auth")
@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService<EnvConfig, true>,
  ) {}

  @Post("register")
  @ApiOperation({ summary: "Register a new customer account (merges guest cart if present)" })
  async register(
    @Body() dto: RegisterDto,
    @GuestToken() guestToken: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.register(dto, guestToken);
    this.setRefreshCookie(res, result.refreshToken);
    return result;
  }

  @Post("login")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Sign in with email & password (merges guest cart if present)" })
  async login(
    @Body() dto: LoginDto,
    @GuestToken() guestToken: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.login(dto, guestToken);
    this.setRefreshCookie(res, result.refreshToken);
    return result;
  }

  @Post("demo-login")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "1-Click Demo Customer or Demo Admin login" })
  async demoLogin(
    @Body() dto: DemoLoginDto,
    @GuestToken() guestToken: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.demoLogin(dto, guestToken);
    this.setRefreshCookie(res, result.refreshToken);
    return result;
  }

  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Rotate refresh token and issue fresh JWT access token" })
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const token = dto.refreshToken || (req.cookies?.[REFRESH_COOKIE] as string | undefined);
    const result = await this.auth.refresh(token);
    this.setRefreshCookie(res, result.refreshToken);
    return result;
  }

  @Post("logout")
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth("JWT-auth")
  @ApiOperation({ summary: "Revoke refresh token and clear session cookie" })
  async logout(@CurrentUser() user: AuthenticatedUser, @Res({ passthrough: true }) res: Response) {
    res.clearCookie(REFRESH_COOKIE, { path: "/" });
    return this.auth.logout(user.id);
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth("JWT-auth")
  @ApiOperation({ summary: "Return currently authenticated user profile" })
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.auth.getProfile(user.id);
  }

  @Get("google")
  @UseGuards(AuthGuard("google"))
  @ApiOperation({ summary: "Initiate Google OAuth 2.0 sign-in" })
  googleAuth() {
    if (!this.auth.isGoogleOAuthConfigured()) {
      throw new ServiceUnavailableException({
        code: "GOOGLE_OAUTH_NOT_CONFIGURED",
        message: "Google OAuth credentials are not configured in this environment.",
      });
    }
  }

  @Get("google/callback")
  @UseGuards(AuthGuard("google"))
  @ApiOperation({ summary: "Google OAuth 2.0 callback handler" })
  async googleCallback(
    @Req() req: Request & { user?: GoogleOAuthProfile },
    @GuestToken() guestToken: string | undefined,
    @Res() res: Response,
  ) {
    if (!this.auth.isGoogleOAuthConfigured() || !req.user) {
      throw new ServiceUnavailableException({
        code: "GOOGLE_OAUTH_NOT_CONFIGURED",
        message: "Google OAuth is unavailable.",
      });
    }
    const result = await this.auth.handleGoogleLogin(req.user, guestToken);
    this.setRefreshCookie(res, result.refreshToken);
    const frontendUrl = this.config.get("FRONTEND_URL", { infer: true });
    res.redirect(`${frontendUrl}/en/account?token=${encodeURIComponent(result.accessToken)}`);
  }

  private setRefreshCookie(res: Response, token: string): void {
    const isProd = this.config.get("NODE_ENV", { infer: true }) === "production";
    res.cookie(REFRESH_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }
}
