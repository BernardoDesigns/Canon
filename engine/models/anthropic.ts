import Anthropic from "@anthropic-ai/sdk";
import { MAX_OUTPUT_TOKENS, MODEL } from "./config.ts";
import { ANSWER_SCHEMA, type AnswerDraft, type ModelProvider, type ModelRequest, type ModelResult, type Usage } from "./types.ts";

/** Server-side only. The key is read from the environment here and nowhere else. */
function client(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
  return new Anthropic({ apiKey });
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

/** Reads the JSON answer. An unreadable reply becomes an escalation instead of crashing the run. */
export function draftOf(message: Pick<Anthropic.Messages.Message, "content" | "stop_reason">): AnswerDraft {
  const text = message.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  try {
    const draft = JSON.parse(text) as AnswerDraft;
    if (typeof draft.escalate === "boolean" && Array.isArray(draft.citations)) return draft;
  } catch {
    // fall through
  }
  return {
    answer: null,
    citations: [],
    confidence: "low",
    escalate: true,
    escalate_reason: `The model's reply couldn't be read as an answer (stop_reason: ${message.stop_reason ?? "unknown"}).`,
  };
}

const POLL_MS = 10_000;
const BATCH_TIMEOUT_MS = 2 * 60 * 60 * 1000;

export const anthropicProvider: ModelProvider = {
  name: "anthropic",
  async complete(request: ModelRequest): Promise<ModelResult> {
    const message = await client().messages.create(params(request));
    return { draft: draftOf(message), usage: usageOf(message.usage), batch: false };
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
      status = await c.messages.batches.retrieve(batch.id);
    }
    const out: ModelResult[] = new Array(requests.length);
    for await (const item of await c.messages.batches.results(batch.id)) {
      const i = Number(item.custom_id.slice(1));
      if (item.result.type === "succeeded") {
        out[i] = { draft: draftOf(item.result.message), usage: usageOf(item.result.message.usage), batch: true };
      } else {
        out[i] = {
          draft: { answer: null, citations: [], confidence: "low", escalate: true, escalate_reason: `Batch request ${item.result.type}` },
          usage: { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
          batch: true,
        };
      }
    }
    return out;
  },
};
