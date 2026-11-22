/** Parses AUTH_ALLOWLIST: comma-separated emails, case-insensitive. Empty means nobody (fail closed). */
export function parseAllowlist(raw: string | undefined): Set<string> {
  return new Set((raw ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean));
}

export function isAllowed(email: string | null | undefined, allowlist: Set<string>): boolean {
  return !!email && allowlist.has(email.trim().toLowerCase());
}

/**
 * Auth.js signIn callback rule: only allowlisted people can sign in, with any provider.
 * Auth.js runs this before it creates a user record, so strangers never get one in the
 * store, and it runs before an email link is sent, so the email form can't mail them
 * either. The gate's 403 stays as the second wall.
 */
export function allowSignIn(args: { user: { email?: string | null } }, allowlist: Set<string>): boolean {
  return isAllowed(args.user.email, allowlist);
}
