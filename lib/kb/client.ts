/**
 * The typed browser client for the API routes. The tenant goes in the URL only;
 * the server resolves and checks it again on every request.
 */
import type { Answer, ApiError, AskInput, Decision, DemoQuestion, EvalRun, EvalRunSummary, ReviewInput } from "./types.ts";

export type KbClient = ReturnType<typeof kbClient>;

export type Result<T> = { ok: true; data: T } | ({ ok: false; status: number } & ApiError);

export function kbClient(tenant: string, opts: { fetch?: typeof fetch; base?: string } = {}) {
  const f = opts.fetch ?? fetch;
  const base = `${opts.base ?? ""}/api/${encodeURIComponent(tenant)}`;
  async function call<T>(path: string, init?: RequestInit): Promise<Result<T>> {
    const res = await f(`${base}${path}`, { ...init, headers: { "content-type": "application/json", ...init?.headers } });
    const body = await res.json().catch(() => ({ state: "bad_request", error: `Unexpected response (${res.status})` }));
    return res.ok ? { ok: true, data: body as T } : { ok: false, status: res.status, ...(body as ApiError) };
  }
  return {
    ask: (input: AskInput) => call<Answer>("/ask", { method: "POST", body: JSON.stringify(input) }),
    /** The questions read-only demo mode can answer. Empty outside demo mode. */
    demoQuestions: () => call<DemoQuestion[]>("/ask"),
    review: (input: ReviewInput) => call<Decision>("/review", { method: "POST", body: JSON.stringify(input) }),
    decisions: () => call<Decision[]>("/review"),
    evalRuns: () => call<EvalRunSummary[]>("/eval-runs"),
    evalRun: (id: string) => call<EvalRun>(`/eval-runs/${encodeURIComponent(id)}`),
  };
}
