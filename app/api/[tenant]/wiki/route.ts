import { withAuthorizedTenant } from "../../../../auth/index.ts";
import type { DemoHandler } from "../../../../auth/gate.ts";
import { getWiki } from "../../../../lib/kb/server.ts";

type Params = { tenant: string };
const all: DemoHandler<Params> = async (_req, { tenant }) => Response.json(await getWiki(tenant));

/**
 * GET → every rule in force today for this company, each with what the Wiki page needs to list, search and flag it.
 * Never calls a model and never counts toward the daily question cap. Public in read-only demo mode.
 */
export const GET = withAuthorizedTenant<Params>(all, { demo: all });
