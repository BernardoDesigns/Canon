import { withAuthorizedTenant } from "../../../../auth/index.ts";
import { replay } from "../../../../lib/kb/demo.ts";
import { apiError, readJson } from "../../../../lib/kb/http.ts";
import { ask } from "../../../../lib/kb/server.ts";
import type { AskInput } from "../../../../lib/kb/types.ts";
import { parseAskInput } from "../../../../lib/kb/validate.ts";

async function input(req: Request): Promise<AskInput | Response> {
  const body = await readJson(req);
  if (!body.ok) return apiError(400, "bad_request", body.error);
  const parsed = parseAskInput(body.value);
  return parsed.ok ? parsed.value : apiError(400, "bad_request", parsed.error);
}

/**
 * POST { question, as_of? } → the answer contract (plan 3.4). Counts toward the daily
 * question cap. In read-only demo mode, everyone gets a recorded answer instead and no
 * model is ever called.
 */
export const POST = withAuthorizedTenant(
  async (req, { tenant }) => {
    const i = await input(req);
    return i instanceof Response ? i : Response.json(await ask(tenant, i));
  },
  {
    question: true,
    demo: async (req, { tenant }) => {
      const i = await input(req);
      return i instanceof Response ? i : Response.json(await replay(tenant, i));
    },
  },
);
