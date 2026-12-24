/** What the sign-in pages say and decide (docs/specs/login-pages.md). No React, nothing from the server. */

/** Why signing in stopped: the account isn't on the list, the emailed link was used or is too old, or anything else. */
export type Problem = "not_listed" | "old_link" | "other";

type Words = { title: string; text: string; action: string };

export const OTHER: Words = {
  title: "Signing in didn't work",
  text: "Try again. If it keeps happening, tell the person who invited you.",
  action: "Try again",
};

export const problemWords = (minutes: number): Record<Problem, Words> => ({
  not_listed: {
    title: "This account isn't on the list",
    text: "Sign in with an account that is, or ask the person who invited you to add this one.",
    action: "Use another account",
  },
  old_link: { title: "This link doesn't work any more", text: `Links work once, for ${minutes} minutes.`, action: "Get a new link" },
  other: OTHER,
});

/** From the error's name in the address, as Auth.js puts it there. */
export function problemFrom(error: string | undefined): Problem | undefined {
  if (!error) return undefined;
  if (error === "AccessDenied") return "not_listed";
  return error === "Verification" ? "old_link" : "other";
}

/** What is wrong with a typed address, or nothing. */
export function addressFault(typed: string): string {
  if (!typed.trim()) return "Enter your email address";
  return /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(typed.trim()) ? "" : "Enter an address like name@company.com";
}

export type Ways = { email: boolean; github: boolean };

/** Email needs a service to send it, which a production build has none of until Phase 4 (auth/email.ts). */
export const signInWays = (env: NodeJS.ProcessEnv): Ways => ({
  email: env.NODE_ENV !== "production",
  github: Boolean(env.AUTH_GITHUB_ID && env.AUTH_GITHUB_SECRET),
});

/** Auth.js answers a sent link with the address of its "check your email" page, and some failures with its error page's instead of throwing. */
export const linkSent = (answer: string) => new URL(answer, "http://canon").pathname.endsWith("/verify-request");
