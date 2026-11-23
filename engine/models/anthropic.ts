import Anthropic from "@anthropic-ai/sdk";
import { MAX_OUTPUT_TOKENS, MODEL, REQUEST_TIMEOUT_MS } from "./config.ts";
import { ANSWER_SCHEMA, ModelTimeoutError, type AnswerDraft, type ModelProvider, type ModelRequest, type ModelResult, type Usage } from "./types.ts";

/**
 * Server-side only. The key is read from the environment here and nowhere else.
 * The SDK retries failed calls twice by default, which would break the one-retry
 * rule (plan 7.1), so its retries are off. Only the batch status check turns them on.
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
    // Lowest thinking setting on Sonnet 5.5 (no extended thinking, plan 7.1).
    thinking: { type: "between_tools" as const },
    // The API guarantees the reply is JSON matching ANSWER_SCHEMA.
    output_config: { effort: "low" as const, format: { type: "json_schema" as const, schema: ANSWER_SCHEMA } },
  };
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
/** Checking a batch's status isn't a model call, and a blip there would lose a paid run. */
const POLL_RETRIES = 2;
const BATCH_TIMEOUT_MS = 2 * 60 * 60 * 1000;

export const anthropicProvider: ModelProvider = {
  name: "anthropic",
  async complete(request: ModelRequest): Promise<ModelResult> {
    // The SDK's own timeout stops once the reply starts, so this one covers the whole call.
    const giveUp = new AbortController();
    const timer = setTimeout(() => giveUp.abort(), REQUEST_TIMEOUT_MS);
    try {
      const message = await client().messages.create(params(request), { signal: giveUp.signal });
      return { ...draftOf(message), usage: usageOf(message.usage), batch: false };
    } catch (e) {
      throw giveUp.signal.aborted ? new ModelTimeoutError(REQUEST_TIMEOUT_MS) : e;
    } finally {
      clearTimeout(timer);
    }
  },
  async completeMany(requests: ModelRequest[]): Promise<ModelResult[]> {
    const c = client();
    const batch = await c.messages.batches.create({
      requests: requests.map((r, i) => ({ custom_id: `q${i}`, params: params(r) })),
    });
    const started = Date.now();
    let status = batch;
    while (status.processing_status !== "ended") {
      if (Date.now() - started > BATCH_TIMEOUT_MS) throw new Error(`Batch ${batch.id} still running after 2 hours`);
      await new Promise((r) => setTimeout(r, POLL_MS));
      status = await c.messages.batches.retrieve(batch.id, {}, { maxRetries: POLL_RETRIES });
    }
    const out: ModelResult[] = new Array(requests.length);
    for await (const item of await c.messages.batches.results(batch.id)) {
      const i = Number(item.custom_id.slice(1));
      if (item.result.type === "succeeded") {
        out[i] = { ...draftOf(item.result.message), usage: usageOf(item.result.message.usage), batch: true };
      } else {
        out[i] = {
          draft: null,
          unreadable: `Batch request ${item.result.type}`,
          usage: { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
          batch: true,
        };
      }
    }
    return out;
  },
};
