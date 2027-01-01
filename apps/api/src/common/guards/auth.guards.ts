import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Reflector } from "@nestjs/core";
import { AuthGuard } from "@nestjs/passport";
import { Role } from "@prisma/client";
import type { Request } from "express";
import { AuditService } from "../../modules/audit/audit.module";
import {
  AuthenticatedUser,
  DEMO_SANDBOX_ACTION_KEY,
  ROLES_KEY,
} from "../decorators/auth.decorators";
import type { EnvConfig } from "../env.schema";

@Injectable()
export class JwtAuthGuard extends AuthGuard("jwt") {}

@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard("jwt") {
  override handleRequest<TUser = AuthenticatedUser | undefined>(
    _err: unknown,
    user: TUser,
  ): TUser {
    return (user || undefined) as TUser;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }
    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const user = request.user;
    if (!user || !requiredRoles.includes(user.role)) {
      throw new ForbiddenException({
        code: "FORBIDDEN_ROLE",
        message: "You do not have permission to perform this action.",
      });
    }
    return true;
  }
}

@Injectable()
export class DemoSandboxGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: ConfigService<EnvConfig, true>,
    private readonly audit: AuditService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const readonlyEnabled = this.config.get("DEMO_MODE_READONLY_ADMIN", { infer: true });
    if (!readonlyEnabled) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const user = request.user;
    if (!user || !user.isDemo || user.role !== Role.ADMIN) {
      return true;
    }

    const action =
      this.reflector.getAllAndOverride<string>(DEMO_SANDBOX_ACTION_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? `${request.method} ${request.path}`;

    await this.audit.log({
      actorUserId: user.id,
      actorIsDemo: true,
      action: `BLOCKED_DEMO_SANDBOX:${action}`,
      entityType: "ADMIN_SANDBOX",
      entityId: typeof request.params?.id === "string" ? request.params.id : null,
      metadata: {
        method: request.method,
        path: request.originalUrl || request.url,
      },
    });

    throw new ForbiddenException({
      code: "DEMO_SANDBOX_READONLY",
      message:
        "Demo Admin operates in read-only sandbox mode. You can preview analytics and AI Co-pilot drafts, but live catalog and destructive mutations are locked.",
    });
  }
}
