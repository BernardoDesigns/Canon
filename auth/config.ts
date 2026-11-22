import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import { allowSignIn, parseAllowlist } from "./allowlist.ts";
import { storeAdapter } from "./adapter.ts";
import { emailProvider } from "./email.ts";
import { fileStore } from "./store.ts";

export const store = fileStore();

/**
 * Auth.js (v5): GitHub and email sign-in, JWT sessions. AUTH_SECRET, AUTH_GITHUB_ID
 * and AUTH_GITHUB_SECRET are read by Auth.js from the server environment.
 *
 * The allowlist is enforced in the gate (403), not here, with one exception:
 * a sign-in link is never sent to an address that isn't on the list, so the
 * email form can't be used to send mail to strangers.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: storeAdapter(store),
  session: { strategy: "jwt" },
  providers: [GitHub, emailProvider()],
  callbacks: {
    signIn: ({ user, email }) => allowSignIn({ user, email }, parseAllowlist(process.env.AUTH_ALLOWLIST)),
  },
});
