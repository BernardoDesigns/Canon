import { withAuthorizedTenant } from "../../../../../auth/index.ts";
import { apiError } from "../../../../../lib/kb/http.ts";
import { getEvalRun } from "../../../../../lib/kb/server.ts";

/** GET → one eval run with every question's result. */
export const GET = withAuthorizedTenant<{ tenant: string; run: string }>(async (_req, { tenant, params }) => {
  const run = await getEvalRun(tenant, params.run);
  return run ? Response.json(run) : apiError(404, "not_found", "No such eval run for this knowledge base.");
});
