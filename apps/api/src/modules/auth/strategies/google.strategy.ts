import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PassportStrategy } from "@nestjs/passport";
import { Profile, Strategy, VerifyCallback } from "passport-google-oauth20";
import type { EnvConfig } from "../../../common";

export interface GoogleOAuthProfile {
  googleId: string;
  email: string;
  name: string;
}

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, "google") {
  constructor(config: ConfigService<EnvConfig, true>) {
    const clientID = config.get("GOOGLE_CLIENT_ID", { infer: true }) || "disabled-client-id";
    const clientSecret =
      config.get("GOOGLE_CLIENT_SECRET", { infer: true }) || "disabled-client-secret";
    const backendUrl = config.get("BACKEND_URL", { infer: true });

    super({
      clientID,
      clientSecret,
      callbackURL: `${backendUrl}/auth/google/callback`,
      scope: ["email", "profile"],
    });
  }

  validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): void {
    const email = profile.emails?.[0]?.value;
    if (!email) {
      done(new Error("Google account did not return an email address"), false);
      return;
    }

    const user: GoogleOAuthProfile = {
      googleId: profile.id,
      email: email.toLowerCase(),
      name: profile.displayName || email.split("@")[0],
    };
    done(null, user);
  }
}
