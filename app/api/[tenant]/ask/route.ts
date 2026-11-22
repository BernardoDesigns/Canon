import { withAuthorizedTenant } from "../../../../auth/index.ts";
import { apiError, readJson } from "../../../../lib/kb/http.ts";
import { ask } from "../../../../lib/kb/server.ts";
import { parseAskInput } from "../../../../lib/kb/validate.ts";

/** POST { question, as_of? } → the answer contract (plan 3.4). Counts toward the daily question cap. */
export const POST = withAuthorizedTenant(async (req, { tenant }) => {
  const body = await readJson(req);
  if (!body.ok) return apiError(400, "bad_request", body.error);
  const input = parseAskInput(body.value);
  if (!input.ok) return apiError(400, "bad_request", input.error);
  return Response.json(await ask(tenant, input.value));
}, { question: true });
