import { withAuthorizedTenant } from "../../../../../auth/index.ts";
import type { DemoHandler } from "../../../../../auth/gate.ts";
import { apiError } from "../../../../../lib/kb/http.ts";
import { getEvalRun } from "../../../../../lib/kb/server.ts";

type Params = { tenant: string; run: string };
const one: DemoHandler<Params> = async (_req, { tenant, params }) => {
  const run = await getEvalRun(tenant, params.run);
  return run ? Response.json(run) : apiError(404, "not_found", "No such eval run for this knowledge base.");
};

/** GET → one eval run with every question's result. Public in read-only demo mode. */
export const GET = withAuthorizedTenant<Params>(one, { demo: one });
