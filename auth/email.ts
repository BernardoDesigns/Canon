import type { EmailConfig } from "next-auth/providers/email";
import { EMAIL_LINK_MAX_AGE_S } from "./limits.ts";

/**
 * Email magic-link sign-in. Locally the link is printed in the server log instead
 * of being emailed, so sign-in works with no email service. A production build
 * refuses to fall back to the log: real sending (Resend) is wired in Phase 4, and
 * until then email sign-in fails loudly there instead of silently doing nothing.
 */
export function emailProvider(env: NodeJS.ProcessEnv = process.env, log: (line: string) => void = console.log): EmailConfig {
  return {
    id: "email",
    type: "email",
    name: "Email",
    from: "Canon <no-reply@canon.invalid>",
    maxAge: EMAIL_LINK_MAX_AGE_S,
    options: {},
    async sendVerificationRequest({ identifier, url }) {
      if (env.NODE_ENV === "production") {
        throw new Error("Email sign-in has no email service on this deployment yet (wired in Phase 4). Use GitHub sign-in.");
      }
      log(`[canon] Sign-in link for ${identifier} (valid ${EMAIL_LINK_MAX_AGE_S / 60} minutes): ${url}`);
    },
  };
}
