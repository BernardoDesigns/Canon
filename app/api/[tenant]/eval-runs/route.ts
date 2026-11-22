import { withAuthorizedTenant } from "../../../../auth/index.ts";
import type { DemoHandler } from "../../../../auth/gate.ts";
import { listEvalRuns } from "../../../../lib/kb/server.ts";

const list: DemoHandler = async (_req, { tenant }) => Response.json(await listEvalRuns(tenant));

/** GET → this tenant's eval runs, newest first, summaries only. Public in read-only demo mode. */
export const GET = withAuthorizedTenant(list, { demo: list });
