import { withAuthorizedTenant } from "../../../../../auth/index.ts";
import type { DemoHandler } from "../../../../../auth/gate.ts";
import { apiError } from "../../../../../lib/kb/http.ts";
import { getClause } from "../../../../../lib/kb/server.ts";

type Params = { tenant: string; clause: string };
const one: DemoHandler<Params> = async (_req, { tenant, params }) => {
  const clause = await getClause(tenant, params.clause);
  return clause ? Response.json(clause) : apiError(404, "not_found", "No such clause for this company.");
};

/**
 * GET → one clause by its name and version, such as `returns-window@v2`, with the wording to compare it with.
 * Never calls a model and never counts toward the daily question cap. Public in read-only demo mode.
 */
export const GET = withAuthorizedTenant<Params>(one, { demo: one });
