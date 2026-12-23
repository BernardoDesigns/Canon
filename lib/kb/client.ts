/**
 * The typed browser client for the API routes. The tenant goes in the URL only;
 * the server resolves and checks it again on every request.
 */
import type { ApiError, AskInput, ClauseView, Decision, DemoQuestion, EvalRun, EvalRunSummary, OpenQuestion, ReviewInput, TitledAnswer, WikiRule } from "./types.ts";

export type KbClient = ReturnType<typeof kbClient>;

export type Result<T> = { ok: true; data: T } | ({ ok: false; status: number } & ApiError);

export function kbClient(tenant: string, opts: { fetch?: typeof fetch; base?: string } = {}) {
  const f = opts.fetch ?? fetch;
  const base = `${opts.base ?? ""}/api/${encodeURIComponent(tenant)}`;
  async function call<T>(path: string, init?: RequestInit): Promise<Result<T>> {
    const res = await f(`${base}${path}`, { ...init, headers: { "content-type": "application/json", ...init?.headers } });
    const body = await res.json().catch(() => ({ state: res.status >= 500 ? "server_error" : "bad_request", error: `Unexpected response (${res.status})` }));
    if (res.ok) return { ok: true, data: body as T };
    const wait = Number(res.headers.get("retry-after"));
    // The body goes first: nothing in it can overwrite the reply's real status.
    return { ...(body as ApiError), ok: false, status: res.status, ...(wait > 0 ? { retry_after_seconds: wait } : {}) };
  }
  return {
    ask: (input: AskInput) => call<TitledAnswer>("/ask", { method: "POST", body: JSON.stringify(input) }),
    /** One clause by its name and version, such as `returns-window@v2`. */
    clause: (name: string) => call<ClauseView>(`/clauses/${encodeURIComponent(name)}`),
    /** Every rule in force today, each with what the Wiki page lists it by. */
    wiki: () => call<WikiRule[]>("/wiki"),
    /** Everything the company's documents leave open. */
    questions: () => call<OpenQuestion[]>("/questions"),
    /** The questions read-only demo mode can answer. Empty outside demo mode. */
    demoQuestions: () => call<DemoQuestion[]>("/ask"),
    review: (input: ReviewInput) => call<Decision>("/review", { method: "POST", body: JSON.stringify(input) }),
    decisions: () => call<Decision[]>("/review"),
    evalRuns: () => call<EvalRunSummary[]>("/eval-runs"),
    evalRun: (id: string) => call<EvalRun>(`/eval-runs/${encodeURIComponent(id)}`),
  };
}
