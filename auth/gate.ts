import path from "node:path";
import { ROOT } from "../engine/paths.ts";
import { OWN, ownCompany } from "../engine/setup-state.ts";
import { assertTenant, type Tenant } from "../engine/tenants.ts";
import { isAllowed } from "./allowlist.ts";
import { IP_REQUESTS_PER_MINUTE, QUESTIONS_PER_USER_PER_DAY } from "./limits.ts";
import type { Store } from "./store.ts";

declare const authorized: unique symbol;
/**
 * A tenant that passed the gate. Only `withAuthorizedTenant()` creates one, and
 * `lib/kb` only accepts this type, so code that skips the gate doesn't compile.
 */
export type AuthorizedTenant = Tenant & { /** The folder that holds its raw/, wiki/ and review/. */ readonly root: string; readonly [authorized]: true };

export interface GateUser { email: string }

export interface GateDeps {
  /** The signed-in user, or null. Never reads the request body. */
  session(req: Request): Promise<GateUser | null>;
  store: Store;
  allowlist(): Set<string>;
  /** People allowed to write review decisions (AUTH_REVIEWERS). Empty means nobody. */
  reviewers(): Set<string>;
  /** True on any hosted deployment. Review writes are refused there in v1. */
  hosted(): boolean;
  /** "readonly" serves the public replay demo (DEMO_MODE). */
  demoMode(): "readonly" | null;
  root?: string;
  now?(): number;
}

export type TenantParams = { tenant: string };
export type RouteContext<P extends TenantParams = TenantParams> = { params: Promise<P> };
/** `params` carries the route's other segments (for example a run id). `tenant` is the checked one; never use `params.tenant`. */
export type GatedHandler<P extends TenantParams = TenantParams> = (req: Request, ctx: { tenant: AuthorizedTenant; user: GateUser; params: Omit<P, "tenant"> }) => Promise<Response>;
/** What a route serves to everyone in read-only demo mode. No session, and nothing that can reach a model. */
export type DemoHandler<P extends TenantParams = TenantParams> = (req: Request, ctx: { tenant: AuthorizedTenant; params: Omit<P, "tenant"> }) => Promise<Response>;

export interface GateOptions<P extends TenantParams = TenantParams> {
  /** Counts toward the per-person daily question cap. Set on routes that can reach the model. */
  question?: boolean;
  /** Writes review decisions: owner-only (AUTH_REVIEWERS), local-only in v1, refused in demo mode. */
  reviewWrite?: boolean;
  /** Adds or removes documents: a person's own company only, and local-only until hosted storage exists. */
  documents?: boolean;
  /**
   * In read-only demo mode, serve this to everyone instead of the handler. Routes
   * without one keep the normal sign-in gate in demo mode (and writes are refused).
   */
  demo?: DemoHandler<P>;
}

/** Error bodies the app can switch on. `state` is stable; `error` is for people. */
export type GateState =
  | "rate_limited" | "signed_out" | "not_allowed" | "unknown_tenant" | "limit_reached"
  | "not_reviewer" | "review_local_only" | "demo_readonly"
  | "documents_local_only" | "not_your_company" | "review_not_yet";

function deny(status: number, state: GateState, error: string, headers: Record<string, string> = {}): Response {
  return Response.json({ state, error }, { status, headers });
}

/** The caller's IP. On Vercel the platform sets x-forwarded-for; locally it may be missing. */
export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip")?.trim() || "unknown";
}

const utcDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * Builds `withAuthorizedTenant()`, the single gate in front of every API route
 * (plan section 7.2). Checks run in this order and stop at the first failure:
 *
 * 1. Per-IP rate limit                       429 rate_limited
 *    Read-only demo mode only:
 *    a. Routes with a demo handler: check the tenant (404), then serve the demo
 *       handler to everyone. No session, no model.
 *    b. Review writes                         403 demo_readonly
 * 2. Signed in                               401 signed_out
 * 3. On the allowlist                        403 not_allowed
 * 4. Tenant from the route, never the body   404 unknown_tenant
 *    `mine` is the signed-in person's own company, and only here: in the demo it is the finished one in demo/mine/.
 *    Document routes only:
 *    a. On a hosted deployment                403 documents_local_only
 *    b. For a demo company                    403 not_your_company
 * 5. Review writes only:
 *    a. On a hosted deployment                403 review_local_only (even for reviewers)
 *    b. In a person's own company             403 review_not_yet
 *    c. On AUTH_REVIEWERS                     403 not_reviewer
 * 6. Daily question cap (question routes)    429 limit_reached
 *    The question is counted before the handler runs, so parallel requests can't
 *    slip past the cap, and given back if the request fails.
 *
 * The handler, and with it anything that can create a model provider, runs only
 * after all of these pass.
 */
export function makeGate(deps: GateDeps) {
  const now = () => deps.now?.() ?? Date.now();
  return function withAuthorizedTenant<P extends TenantParams = TenantParams>(handler: GatedHandler<P>, opts: GateOptions<P> = {}) {
    return async (req: Request, route: RouteContext<P>): Promise<Response> => {
      const t = now();
      const minute = Math.floor(t / 60_000);
      const hits = await deps.store.incr(`ip:${clientIp(req)}:${minute}`, 60_000);
      if (hits > IP_REQUESTS_PER_MINUTE) {
        return deny(429, "rate_limited", "Too many requests from this address. Try again in a minute.", { "Retry-After": String(60 - Math.floor((t % 60_000) / 1000)) });
      }

      const { tenant: tenantId, ...params } = await route.params;
      const root = deps.root ?? ROOT;
      const resolve = (root: string): (Tenant & { root: string }) | null => {
        try {
          return { ...assertTenant(tenantId, root), root };
        } catch {
          return null;
        }
      };

      if (deps.demoMode() === "readonly") {
        if (opts.demo) {
          // Everyone gets the same finished company, so nothing here is about the visitor.
          const tenant = resolve(tenantId === OWN ? path.join(root, "demo", OWN) : root);
          if (!tenant) return deny(404, "unknown_tenant", "No such knowledge base.");
          return opts.demo(req, { tenant: tenant as AuthorizedTenant, params });
        }
        if (opts.reviewWrite) return deny(403, "demo_readonly", "This demo is read-only. Review decisions can't be changed here.");
      }

      const user = await deps.session(req);
      if (!user?.email) return deny(401, "signed_out", "Sign in to use live answers.");
      if (!isAllowed(user.email, deps.allowlist())) return deny(403, "not_allowed", "This account isn't on the list for live answers.");

      const tenant = tenantId === OWN ? await ownCompany(user.email, root) : resolve(root);
      if (!tenant) return deny(404, "unknown_tenant", "No such knowledge base.");

      if (opts.documents) {
        if (deps.hosted()) return deny(403, "documents_local_only", "Adding your own documents works in a local copy of Canon for now.");
        if (tenantId !== OWN) return deny(403, "not_your_company", "This is a demo company. Add documents to your own company instead.");
      }
      if (opts.reviewWrite) {
        if (deps.hosted()) return deny(403, "review_local_only", "Review is local-only in v1. Record decisions from a local copy of Canon.");
        if (tenantId === OWN) return deny(403, "review_not_yet", "Questions in your own company can't be settled yet.");
        if (!isAllowed(user.email, deps.reviewers())) return deny(403, "not_reviewer", "Only the knowledge base owner can record review decisions.");
      }

      const run = () => handler(req, { tenant: tenant as AuthorizedTenant, user, params });
      if (opts.question) {
        const counter = `questions:${user.email.toLowerCase()}:${utcDay(t)}`;
        const asked = await deps.store.incr(counter, 26 * 3_600_000);
        if (asked > QUESTIONS_PER_USER_PER_DAY) {
          await deps.store.decr(counter);
          return deny(429, "limit_reached", `You've asked ${QUESTIONS_PER_USER_PER_DAY} questions today, the daily limit. It resets at midnight UTC.`, { "Retry-After": String(Math.ceil((86_400_000 - (t % 86_400_000)) / 1000)) });
        }
        try {
          const res = await run();
          if (!res.ok) await deps.store.decr(counter);
          return res;
        } catch (e) {
          await deps.store.decr(counter);
          throw e;
        }
      }

      return run();
    };
  };
}
