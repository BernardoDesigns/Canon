import { withAuthorizedTenant } from "../../../../auth/index.ts";
import { listEvalRuns } from "../../../../lib/kb/server.ts";

/** GET → this tenant's eval runs, newest first, summaries only. */
export const GET = withAuthorizedTenant(async (_req, { tenant }) => Response.json(await listEvalRuns(tenant)));
