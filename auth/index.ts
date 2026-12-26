import { parseAllowlist } from "./allowlist.ts";
import { auth, store } from "./config.ts";
import { demoLedger, redisCounts, visitorQuestions } from "./counts.ts";
import { demoLive, demoMode, isHosted } from "./env.ts";
import { makeGate, type DemoLive } from "./gate.ts";

/** The demo's live questions, counted in the store that DEMO_LIVE needs. The store's token also keys the scrambling of addresses. */
function live(env: NodeJS.ProcessEnv = process.env): DemoLive | null {
  if (!demoLive(env)) return null;
  const token = env.KV_REST_API_TOKEN ?? "";
  const counts = redisCounts(env.KV_REST_API_URL ?? "", token);
  return { questions: visitorQuestions(counts, token), ledger: demoLedger(counts) };
}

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
  demoLive: () => live(),
});

export { budgetSpent, liveUnavailable } from "./gate.ts";
export type { AuthorizedTenant, GateUser, GiveBack } from "./gate.ts";
