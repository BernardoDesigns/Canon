/** Parses AUTH_ALLOWLIST: comma-separated emails, case-insensitive. Empty means nobody (fail closed). */
export function parseAllowlist(raw: string | undefined): Set<string> {
  return new Set((raw ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean));
}

export function isAllowed(email: string | null | undefined, allowlist: Set<string>): boolean {
  return !!email && allowlist.has(email.trim().toLowerCase());
}

/**
 * Auth.js signIn callback rule. The allowlist is enforced in the gate (403); the one
 * thing refused here is sending a sign-in link to an address that isn't on the list,
 * so the email form can't be used to mail strangers.
 */
export function allowSignIn(args: { user: { email?: string | null }; email?: { verificationRequest?: boolean } }, allowlist: Set<string>): boolean {
  return args.email?.verificationRequest ? isAllowed(args.user.email, allowlist) : true;
}
