import { withAuthorizedTenant } from "../../../../auth/index.ts";
import { apiError, readJson } from "../../../../lib/kb/http.ts";
import { NotFoundError, listDecisions, recordDecision } from "../../../../lib/kb/server.ts";
import { parseReviewInput } from "../../../../lib/kb/validate.ts";

/** GET → every decision for this tenant, oldest first. Open to allowlisted users; signed in even in demo mode. */
export const GET = withAuthorizedTenant(async (_req, { tenant }) => Response.json(await listDecisions(tenant)));

/**
 * POST { target, decision, note?, override? } → appends one line to
 * review/<tenant>/decisions.jsonl. Never writes wiki/. The reviewer is the signed-in user.
 * Owner-only (AUTH_REVIEWERS), local-only in v1, refused in demo mode: all enforced by the gate.
 */
export const POST = withAuthorizedTenant(async (req, { tenant, user }) => {
  const body = await readJson(req);
  if (!body.ok) return apiError(400, "bad_request", body.error);
  const input = parseReviewInput(body.value);
  if (!input.ok) return apiError(400, "bad_request", input.error);
  try {
    return Response.json(await recordDecision(tenant, user, input.value), { status: 201 });
  } catch (e) {
    if (e instanceof NotFoundError) return apiError(404, "not_found", e.message);
    throw e;
  }
}, { reviewWrite: true });
