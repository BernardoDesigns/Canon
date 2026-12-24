import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import { allowSignIn, parseAllowlist } from "./allowlist.ts";
import { storeAdapter } from "./adapter.ts";
import { closedAuth } from "./demo.ts";
import { emailProvider } from "./email.ts";
import { demoMode } from "./env.ts";
import { fileStore, memoryStore } from "./store.ts";

/** The read-only demo is hosted where nothing can be written to disk, and has nothing to keep: only the per-IP count. */
const demo = demoMode() === "readonly";

export const store = demo ? memoryStore() : fileStore();

/**
 * Auth.js (v5): GitHub and email sign-in, JWT sessions. AUTH_SECRET, AUTH_GITHUB_ID
 * and AUTH_GITHUB_SECRET are read by Auth.js from the server environment.
 *
 * Only allowlisted people can sign in (see allowSignIn), and the gate checks the
 * allowlist again on every request (403), so removing someone from the list locks
 * them out even if they still hold a session.
 *
 * The read-only demo has no accounts, so none of this runs there (see closedAuth).
 */
export const { handlers, auth, signIn, signOut } = demo ? closedAuth : NextAuth({
  adapter: storeAdapter(store),
  session: { strategy: "jwt" },
  // Canon's own pages (docs/specs/login-pages.md). One page has the form and says why signing in stopped.
  pages: { signIn: "/sign-in", error: "/sign-in", signOut: "/sign-out" },
  providers: [GitHub, emailProvider()],
  callbacks: {
    signIn: ({ user }) => allowSignIn({ user }, parseAllowlist(process.env.AUTH_ALLOWLIST)),
  },
});
