import { withAuthorizedTenant } from "../../../../auth/index.ts";
import type { DemoHandler } from "../../../../auth/gate.ts";
import { getQuestions } from "../../../../lib/kb/server.ts";

type Params = { tenant: string };
const all: DemoHandler<Params> = async (_req, { tenant }) => Response.json(await getQuestions(tenant));

/**
 * GET → everything this company's documents leave open, one item per question, in the order compile filed them.
 * Never calls a model and never counts toward the daily question cap. Public in read-only demo mode.
 */
export const GET = withAuthorizedTenant<Params>(all, { demo: all });
