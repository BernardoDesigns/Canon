import { withAuthorizedTenant } from "../../../../auth/index.ts";
import { demoQuestions, replay } from "../../../../lib/kb/demo.ts";
import { apiError, readJson } from "../../../../lib/kb/http.ts";
import { ask, notYet } from "../../../../lib/kb/server.ts";
import type { AskInput } from "../../../../lib/kb/types.ts";
import { parseAskInput } from "../../../../lib/kb/validate.ts";

async function input(req: Request): Promise<AskInput | Response> {
  const body = await readJson(req);
  if (!body.ok) return apiError(400, "bad_request", body.error);
  const parsed = parseAskInput(body.value);
  return parsed.ok ? parsed.value : apiError(400, "bad_request", parsed.error);
}

/**
 * GET → the questions read-only demo mode has recorded answers for, open to everyone
 * there. Outside demo mode nothing is replayed, so the list is empty. Never calls a
 * model and never counts toward the daily question cap.
 */
export const GET = withAuthorizedTenant(async () => Response.json([]), {
  demo: async (_req, { tenant }) => Response.json(await demoQuestions(tenant)),
});

/**
 * POST { question, as_of? } → the answer contract (plan 3.4). Counts toward the daily
 * question cap, unless the request fails. In read-only demo mode, everyone gets a recorded answer instead and no
 * model is ever called.
 */
export const POST = withAuthorizedTenant(
  async (req, { tenant, user }) => {
    const i = await input(req);
    if (i instanceof Response) return i;
    const wait = await notYet(tenant, user);
    if (wait) return apiError(409, wait.state, wait.error);
    try {
      return Response.json(await ask(tenant, i));
    } catch (e) {
      // The question isn't logged, only what went wrong.
      console.error(`Ask failed (${tenant.id}): ${e instanceof Error ? `${e.name}: ${e.message}` : "unknown error"}`);
      return apiError(502, "server_error", "Canon couldn't answer this question.");
    }
  },
  {
    question: true,
    demo: async (req, { tenant }) => {
      const i = await input(req);
      return i instanceof Response ? i : Response.json(await replay(tenant, i));
    },
  },
);
