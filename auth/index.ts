import { parseAllowlist } from "./allowlist.ts";
import { auth, store } from "./config.ts";
import { demoMode, isHosted } from "./env.ts";
import { makeGate } from "./gate.ts";

/** The gate every API route goes through, bound to the real session, store, lists and deployment settings. */
export const withAuthorizedTenant = makeGate({
  async session() {
    const s = await auth();
    return s?.user?.email ? { email: s.user.email } : null;
  },
  store,
  allowlist: () => parseAllowlist(process.env.AUTH_ALLOWLIST),
  reviewers: () => parseAllowlist(process.env.AUTH_REVIEWERS),
  hosted: () => isHosted(),
  demoMode: () => demoMode(),
});

export type { AuthorizedTenant, GateUser } from "./gate.ts";
