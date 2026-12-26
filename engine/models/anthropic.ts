import Anthropic from "@anthropic-ai/sdk";
import { MAX_OUTPUT_TOKENS, MODEL, REQUEST_TIMEOUT_MS } from "./config.ts";
import { ANSWER_SCHEMA, ModelCallError, type AnswerDraft, type ModelProvider, type ModelRequest, type ModelResult, type StructuredProvider, type StructuredRequest, type StructuredResult, type Usage } from "./types.ts";

/**
 * Server-side only. The key is read from the environment here and nowhere else.
 * The SDK retries failed calls twice by default, which would break the one-retry
 * rule (plan 7.1), so its retries are off. The rule: never retry anything that bills,
 * retry freely what only reads.
 */
function client(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
  return new Anthropic({ apiKey, maxRetries: 0 });
}

export function params(r: ModelRequest) {
  return {
    model: MODEL,
    max_tokens: MAX_OUTPUT_TOKENS,
    system: [{ type: "text" as const, text: r.system, cache_control: { type: "ephemeral" as const } }],
    messages: [{ role: "user" as const, content: r.prompt }],
    // Sonnet 5.6 can't turn thinking off. Adaptive at low effort is its lowest setting (plan 7.1).
    thinking: { type: "adaptive" as const },
    // The API guarantees the reply is JSON matching ANSWER_SCHEMA.
    output_config: { effort: "low" as const, format: { type: "json_schema" as const, schema: ANSWER_SCHEMA } },
  };
}

/** The same model and lowest effort as an answer, with the request's own reply shape and limit. */
export function structuredParams(r: StructuredRequest) {
  return {
    model: MODEL,
    max_tokens: r.maxOutputTokens,
    system: r.system,
    messages: [{ role: "user" as const, content: r.prompt }],
    thinking: { type: "adaptive" as const },
    output_config: { effort: "low" as const, format: { type: "json_schema" as const, schema: r.schema } },
  };
}

/** The reply's JSON, or undefined when it stopped for any reason but being finished. */
export function dataOf(message: Pick<Anthropic.Messages.Message, "content" | "stop_reason">): unknown {
  if (message.stop_reason !== "end_turn") return undefined;
  try {
    return JSON.parse(message.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(""));
  } catch {
    return undefined;
  }
}

function usageOf(u: Anthropic.Messages.Usage): Usage {
  return {
    input_tokens: u.input_tokens,
    output_tokens: u.output_tokens,
    cache_read_input_tokens: u.cache_read_input_tokens ?? 0,
    cache_creation_input_tokens: u.cache_creation_input_tokens ?? 0,
  };
}

/** Reads the JSON answer, or says why it can't be read. */
export function draftOf(message: Pick<Anthropic.Messages.Message, "content" | "stop_reason">): Pick<ModelResult, "draft" | "unreadable"> {
  const text = message.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  try {
    const draft = JSON.parse(text) as AnswerDraft;
    if (typeof draft.escalate === "boolean" && Array.isArray(draft.citations)) return { draft };
  } catch {
    // fall through
  }
  return { draft: null, unreadable: `The model's reply couldn't be read as an answer (stop_reason: ${message.stop_reason ?? "unknown"}).` };
}

const POLL_MS = 10_000;
/** For reading a batch's status and results. Neither bills, and a blip would lose a paid run. */
const READ_RETRIES = 2;
const BATCH_TIMEOUT_MS = 2 * 60 * 60 * 1000;

/** The wait an error reply asks for, in milliseconds. Undefined when it asks for none. */
function retryAfterMs(headers: Headers | undefined): number | undefined {
  const ms = headers?.get("retry-after-ms");
  const after = headers?.get("retry-after");
  const wait = ms ? Number(ms) : !after ? NaN : Number.isNaN(Number(after)) ? Date.parse(after) - Date.now() : Number(after) * 1000;
  return Number.isFinite(wait) ? Math.max(0, wait) : undefined;
}

/** Sorts a failed call. Without a status from the API, or when it timed out while working (504), there's no knowing whether it was billed. */
function callError(e: unknown): unknown {
  const api = e instanceof Anthropic.APIError ? e : undefined;
  const status: number | undefined = api?.status;
  if (status === undefined || status === 504) return new ModelCallError("lost", "The connection to the model dropped before its reply arrived.", { cause: e });
  if (status === 429 || status >= 500) return new ModelCallError("temporary", `The model is temporarily unavailable (${status}).`, { cause: e, retryAfterMs: retryAfterMs(api?.headers) });
  return e;
}

/** One download of a finished batch's results. A download that ends early is an error, not missing answers. */
async function download(c: Anthropic, batchId: string, count: number): Promise<ModelResult[]> {
  const out = new Map<number, ModelResult>();
  for await (const item of await c.messages.batches.results(batchId, {}, { maxRetries: READ_RETRIES })) {
    const i = Number(item.custom_id.slice(1));
    if (item.result.type === "succeeded") {
      out.set(i, { ...draftOf(item.result.message), usage: usageOf(item.result.message.usage), batch: true });
    } else {
      out.set(i, {
        draft: null,
        unreadable: `Batch request ${item.result.type}`,
        usage: { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
        batch: true,
      });
    }
  }
  return Array.from({ length: count }, (_, i) => {
    const r = out.get(i);
    if (!r) throw new Error(`Batch ${batchId} has no result for request ${i}`);
    return r;
  });
}

/** Waits for a submitted batch to end, then downloads its results. */
async function collect(c: Anthropic, batch: Anthropic.Messages.MessageBatch, count: number): Promise<ModelResult[]> {
  const started = Date.now();
  let status = batch;
  while (status.processing_status !== "ended") {
    if (Date.now() - started > BATCH_TIMEOUT_MS) throw new Error("still running after 2 hours");
    await new Promise((r) => setTimeout(r, POLL_MS));
    status = await c.messages.batches.retrieve(batch.id, {}, { maxRetries: READ_RETRIES });
  }
  // The SDK doesn't retry a download that breaks off partway, so the whole download is retried too.
  for (let retries = 0; ; retries++) {
    try {
      return await download(c, batch.id, count);
    } catch (e) {
      if (retries >= READ_RETRIES) throw e;
    }
  }
}

/** Sends one request and gives it up after `timeoutMs`. */
async function send(body: Anthropic.Messages.MessageCreateParamsNonStreaming, timeoutMs: number): Promise<Anthropic.Messages.Message> {
  const c = client();
  // The SDK's own timeout stops once the reply starts, so this one covers the whole call.
  const giveUp = new AbortController();
  const timer = setTimeout(() => giveUp.abort(), timeoutMs);
  try {
    return await c.messages.create(body, { signal: giveUp.signal });
  } catch (e) {
    if (giveUp.signal.aborted) throw new ModelCallError("lost", `The model didn't reply within ${timeoutMs / 1000} seconds.`, { cause: e });
    throw callError(e);
  } finally {
    clearTimeout(timer);
  }
}

export const anthropicProvider: ModelProvider & StructuredProvider = {
  name: "anthropic",
  async complete(request: ModelRequest): Promise<ModelResult> {
    const message = await send(params(request), REQUEST_TIMEOUT_MS);
    return { ...draftOf(message), usage: usageOf(message.usage), batch: false };
  },
  async structured(request: StructuredRequest): Promise<StructuredResult> {
    const message = await send(structuredParams(request), request.timeoutMs);
    return { data: dataOf(message), usage: usageOf(message.usage) };
  },
  async completeMany(requests: ModelRequest[]): Promise<ModelResult[]> {
    const c = client();
    const batch = await c.messages.batches
      .create({ requests: requests.map((r, i) => ({ custom_id: `q${i}`, params: params(r) })) })
      .catch((e: unknown) => { throw callError(e); });
    // From here the batch may be billed, whatever goes wrong.
    try {
      return await collect(c, batch, requests.length);
    } catch (e) {
      throw new ModelCallError("lost", `Batch ${batch.id} was submitted, but its results couldn't be read: ${e instanceof Error ? e.message : "unknown error"}`, { cause: e });
    }
  },
};
