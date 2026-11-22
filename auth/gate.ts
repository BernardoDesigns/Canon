import { assertTenant, type Tenant } from "../engine/tenants.ts";
import { isAllowed } from "./allowlist.ts";
import { IP_REQUESTS_PER_MINUTE, QUESTIONS_PER_USER_PER_DAY } from "./limits.ts";
import type { Store } from "./store.ts";

declare const authorized: unique symbol;
/**
 * A tenant that passed the gate. Only `withAuthorizedTenant()` creates one, and
 * `lib/kb` only accepts this type, so code that skips the gate doesn't compile.
 */
export type AuthorizedTenant = Tenant & { readonly [authorized]: true };

export interface GateUser { email: string }

export interface GateDeps {
  /** The signed-in user, or null. Never reads the request body. */
  session(req: Request): Promise<GateUser | null>;
  store: Store;
  allowlist(): Set<string>;
  root?: string;
  now?(): number;
}

export interface GateOptions {
  /** Counts toward the per-person daily question cap. Set on routes that can reach the model. */
  question?: boolean;
}

export type TenantParams = { tenant: string };
export type RouteContext<P extends TenantParams = TenantParams> = { params: Promise<P> };
/** `params` carries the route's other segments (for example a run id). `tenant` is the checked one; never use `params.tenant`. */
export type GatedHandler<P extends TenantParams = TenantParams> = (req: Request, ctx: { tenant: AuthorizedTenant; user: GateUser; params: Omit<P, "tenant"> }) => Promise<Response>;

/** Error bodies the app can switch on. `state` is stable; `error` is for people. */
export type GateState = "rate_limited" | "signed_out" | "not_allowed" | "unknown_tenant" | "limit_reached";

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
 * 1. Per-IP rate limit                    429 rate_limited
 * 2. Signed in                            401 signed_out
 * 3. On the allowlist                     403 not_allowed
 * 4. Tenant from the route, never the body 404 unknown_tenant
 * 5. Daily question cap (question routes) 429 limit_reached
 *
 * The handler, and with it anything that can create a model provider, runs only
 * after all five pass.
 */
export function makeGate(deps: GateDeps) {
  const now = () => deps.now?.() ?? Date.now();
  return function withAuthorizedTenant<P extends TenantParams = TenantParams>(handler: GatedHandler<P>, opts: GateOptions = {}) {
    return async (req: Request, route: RouteContext<P>): Promise<Response> => {
      const t = now();
      const minute = Math.floor(t / 60_000);
      const hits = await deps.store.incr(`ip:${clientIp(req)}:${minute}`, 60_000);
      if (hits > IP_REQUESTS_PER_MINUTE) {
        return deny(429, "rate_limited", "Too many requests from this address. Try again in a minute.", { "Retry-After": String(60 - Math.floor((t % 60_000) / 1000)) });
      }

      const user = await deps.session(req);
      if (!user?.email) return deny(401, "signed_out", "Sign in to use live answers.");
      if (!isAllowed(user.email, deps.allowlist())) return deny(403, "not_allowed", "This account isn't on the list for live answers.");

      const { tenant: tenantId, ...params } = await route.params;
      let tenant: Tenant;
      try {
        tenant = assertTenant(tenantId, deps.root);
      } catch {
        return deny(404, "unknown_tenant", "No such knowledge base.");
      }

      if (opts.question) {
        const asked = await deps.store.incr(`questions:${user.email.toLowerCase()}:${utcDay(t)}`, 26 * 3_600_000);
        if (asked > QUESTIONS_PER_USER_PER_DAY) {
          return deny(429, "limit_reached", `You've asked ${QUESTIONS_PER_USER_PER_DAY} questions today, the daily limit. It resets at midnight UTC.`);
        }
      }

      return handler(req, { tenant: tenant as AuthorizedTenant, user, params });
    };
  };
}
