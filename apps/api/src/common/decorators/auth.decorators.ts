import { createParamDecorator, ExecutionContext, SetMetadata } from "@nestjs/common";
import { Role } from "@prisma/client";
import type { Request } from "express";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  locale: "en" | "bn";
  isDemo: boolean;
}

export const ROLES_KEY = "roles";
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

export const DEMO_SANDBOX_ACTION_KEY = "demo_sandbox_action";
export const DemoProtected = (action: string) => SetMetadata(DEMO_SANDBOX_ACTION_KEY, action);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser | undefined => {
    const request = ctx.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    return request.user;
  },
);

export const GuestToken = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string | undefined => {
    const request = ctx.switchToHttp().getRequest<Request>();
    const header = request.headers["x-guest-token"];
    if (typeof header === "string" && header.trim().length > 0) {
      return header.trim();
    }
    const cookieToken = request.cookies?.kovadesk_guest_token as string | undefined;
    return cookieToken && cookieToken.trim().length > 0 ? cookieToken.trim() : undefined;
  },
);
