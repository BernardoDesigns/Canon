import { budgetSpent, liveUnavailable, withAuthorizedTenant, type AuthorizedTenant, type GiveBack } from "../../../../auth/index.ts";
import { BudgetExceededError, type Ledger } from "../../../../engine/models/cost.ts";
import { isMockMode } from "../../../../engine/models/index.ts";
import { FailedAttemptError } from "../../../../engine/respond.ts";
import { STEPS } from "../../../../lib/kb/client.ts";
import { demoQuestions, replay } from "../../../../lib/kb/demo.ts";
import { apiError, readJson } from "../../../../lib/kb/http.ts";
import { ask, notYet } from "../../../../lib/kb/server.ts";
import type { ApiError, AskInput, AskLine, Step, TitledAnswer } from "../../../../lib/kb/types.ts";
import { parseAskInput } from "../../../../lib/kb/validate.ts";

async function input(req: Request): Promise<AskInput | Response> {
  const body = await readJson(req);
  if (!body.ok) return apiError(400, "bad_request", body.error);
  const parsed = parseAskInput(body.value);
  return parsed.ok ? parsed.value : apiError(400, "bad_request", parsed.error);
}

/**
 * Sends the answer, or with `Accept: application/x-ndjson` each step as it happens and then the answer (`AskLine`).
 * A reply with steps has begun, as a 200, before it can fail, so its question is given back here.
 */
function answered(req: Request, giveBack: GiveBack, answer: (onStep?: (step: Step) => void) => Promise<TitledAnswer>, failure: (e: unknown) => Response): Promise<Response> | Response {
  if (req.headers.get("accept") !== STEPS) return answer().then((a) => Response.json(a), failure);
  const text = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(stream) {
      // Someone who left closes the stream. The run goes on, because it is paid for.
      const send = (line: AskLine) => {
        try {
          stream.enqueue(text.encode(`${JSON.stringify(line)}\n`));
        } catch {}
      };
      const last = await answer((step) => send({ step })).then(
        (a): AskLine => ({ answer: a }),
        async (e: unknown): Promise<AskLine> => {
          const res = failure(e);
          await giveBack().catch(() => {});
          const wait = Number(res.headers.get("Retry-After"));
          return { failed: { ...((await res.json()) as ApiError), status: res.status, ...(wait ? { retry_after_seconds: wait } : {}) } };
        },
      );
      send(last);
      try {
        stream.close();
      } catch {}
    },
  });
  // no-transform: compressing it would hold the steps back until the end.
  return new Response(body, { headers: { "Content-Type": STEPS, "Cache-Control": "no-store, no-transform" } });
}

/** The question isn't logged, only what went wrong. */
function failed(tenant: AuthorizedTenant, e: unknown): Response {
  console.error(`Ask failed (${tenant.id}): ${e instanceof Error ? `${e.name}: ${e.message}` : "unknown error"}`);
  return apiError(502, "server_error", "Canon couldn't answer this question.");
}

/** A live question in the public demo, on the owner's bill. It never falls back to the made-up answers of mock mode. */
async function askLive(tenant: AuthorizedTenant, i: AskInput, ledger: Ledger, onStep?: (step: Step) => void): Promise<TitledAnswer> {
  if (isMockMode()) throw new Error("No model is set up.");
  const began = Date.now();
  // What this question paid for. One that joined someone else's run paid nothing.
  let usd = 0;
  const metered: Ledger = {
    async reserve(worst) {
      const settle = await ledger.reserve(worst);
      return (actual) => {
        usd += actual;
        return settle(actual);
      };
    },
  };
  const log = (ended: string) => console.log(`Live question (${tenant.id}): ${ended}, $${usd.toFixed(4)}, ${Date.now() - began} ms`);
  try {
    const answer = await ask(tenant, i, { ledger: metered, onStep, throwWhenSpent: true });
    log(answer.escalate ? "handed off" : "answered");
    return answer;
  } catch (e) {
    log(e instanceof Error ? e.name : "failed");
    throw e;
  }
}

/** One question that got no reply can be asked again. Anything else, such as a refused key or a store that is gone, fails for everyone. */
function failedLive(tenant: AuthorizedTenant, e: unknown): Response {
  if (e instanceof BudgetExceededError) return budgetSpent();
  const res = failed(tenant, e);
  return e instanceof FailedAttemptError ? res : liveUnavailable();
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
 * POST { question, as_of?, recorded? } → the answer contract (plan 3.4), with its steps when asked for.
 * Counts toward the daily question cap, unless the request fails. In read-only demo mode everyone
 * gets a recorded answer and no model is called, unless DEMO_LIVE is on and the question isn't
 * marked `recorded`: then it is asked live, on the visitor's own 10 a day and the demo's $2 a day.
 */
export const POST = withAuthorizedTenant(
  async (req, { tenant, user, giveBack }) => {
    const i = await input(req);
    if (i instanceof Response) return i;
    const wait = await notYet(tenant, user);
    if (wait) return apiError(409, wait.state, wait.error);
    return answered(req, giveBack, (onStep) => ask(tenant, i, { onStep }), (e) => failed(tenant, e));
  },
  {
    question: true,
    demo: async (req, { tenant, visitor }) => {
      const i = await input(req);
      if (i instanceof Response) return i;
      if (!visitor || i.recorded) return Response.json(await replay(tenant, i));
      const taken = await visitor.take();
      if (taken instanceof Response) return taken;
      const res = await answered(req, taken.giveBack, (onStep) => askLive(tenant, i, taken.ledger, onStep), (e) => failedLive(tenant, e));
      if (!res.ok) await taken.giveBack();
      return res;
    },
  },
);
