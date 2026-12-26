/**
 * The typed browser client for the API routes. The tenant goes in the URL only;
 * the server resolves and checks it again on every request.
 */
import type { ApiError, AskInput, AskLine, ClauseView, Decision, DemoQuestion, EvalRun, EvalRunSummary, OpenQuestion, ReviewInput, Step, TitledAnswer, WikiRule } from "./types.ts";

/** One JSON value a line (`AskLine`), sent as each is known. */
export const STEPS = "application/x-ndjson";

export type KbClient = ReturnType<typeof kbClient>;

export type Result<T> = { ok: true; data: T } | ({ ok: false; status: number } & ApiError);

export function kbClient(tenant: string, opts: { fetch?: typeof fetch; base?: string } = {}) {
  const f = opts.fetch ?? fetch;
  const base = `${opts.base ?? ""}/api/${encodeURIComponent(tenant)}`;
  const send = (path: string, init?: RequestInit) => f(`${base}${path}`, { ...init, headers: { "content-type": "application/json", ...init?.headers } });
  async function call<T>(path: string, init?: RequestInit): Promise<Result<T>> {
    return read<T>(await send(path, init));
  }
  async function read<T>(res: Response): Promise<Result<T>> {
    const body = await res.json().catch(() => ({ state: res.status >= 500 ? "server_error" : "bad_request", error: `Unexpected response (${res.status})` }));
    if (res.ok) return { ok: true, data: body as T };
    const wait = Number(res.headers.get("retry-after"));
    // The body goes first: nothing in it can overwrite the reply's real status.
    return { ...(body as ApiError), ok: false, status: res.status, ...(wait > 0 ? { retry_after_seconds: wait } : {}) };
  }
  /** Reads the steps as they come. Rejects when the reply ends before its last line, as a lost connection does. */
  async function watched(res: Response, onStep: (step: Step) => void): Promise<Result<TitledAnswer>> {
    let rest = "";
    for (const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader(); ; ) {
      const { done, value } = await reader.read();
      if (done) throw new Error("The reply ended before the answer.");
      const lines = (rest + value).split("\n");
      rest = lines.pop()!;
      for (const text of lines) {
        const line = JSON.parse(text) as AskLine;
        if ("step" in line) onStep(line.step);
        else if ("answer" in line) return { ok: true, data: line.answer };
        else return { ...line.failed, ok: false };
      }
    }
  }
  return {
    /** With `onStep`, the reply tells what Canon does while it does it. */
    async ask(input: AskInput, onStep?: (step: Step) => void): Promise<Result<TitledAnswer>> {
      const res = await send("/ask", { method: "POST", body: JSON.stringify(input), ...(onStep ? { headers: { accept: STEPS } } : {}) });
      return onStep && res.ok && res.body && res.headers.get("content-type")?.startsWith(STEPS) ? watched(res, onStep) : read(res);
    },
    /** Whether a visitor to the demo can ask live questions now. The failure says why not. `live` is false when the demo only has recorded answers. */
    demoLive: () => call<{ live: boolean }>("/ask/live"),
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
