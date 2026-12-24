/** A clause as the model sees it. */
export interface ContextClause {
  id: string;
  title: string;
  quote: string;
  /** The source a citation reports: the newest drop in force on the as-of date. */
  source: string;
  /** Every raw file this clause appears in unchanged, oldest drop first. */
  sources: string[];
  effective_from: string;
  effective_to: string | null;
  conflict?: string; // conflict page id when this clause is disputed
  /** On a person's answer from Review: the question they were answering, as the file in raw/ has it. */
  answers_question?: string;
}

export interface ModelRequest {
  system: string;
  prompt: string;
  /** The structured context behind the prompt, so the mock provider can answer without a model. */
  context: ContextClause[];
}

/** What the model returns, shaped by ANSWER_SCHEMA. */
export interface AnswerDraft {
  answer: string | null;
  citations: { clause_id: string; quote: string }[];
  confidence: "high" | "medium" | "low";
  escalate: boolean;
  escalate_reason: string | null;
}

export interface Usage {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens: number;
  cache_creation_input_tokens: number;
}

export interface ModelResult {
  /** Null when the reply couldn't be read as an answer. It was still paid for. */
  draft: AnswerDraft | null;
  /** Why, when `draft` is null. */
  unreadable?: string;
  usage: Usage;
  batch: boolean;
}

/**
 * A model call that ended with no reply.
 * - `lost`: it ran out of time or the connection dropped. It may still be billed and
 *   reports no usage, so it is charged a worst-case estimate and never retried.
 * - `temporary`: the API refused it for now (overloaded, rate limited, 5xx). Not billed,
 *   so it may use the question's one retry, after the wait the API asks for, if any.
 */
export class ModelCallError extends Error {
  readonly retryAfterMs: number | undefined;
  constructor(readonly kind: "lost" | "temporary", message: string, options: ErrorOptions & { retryAfterMs?: number } = {}) {
    super(message, options);
    this.name = "ModelCallError";
    this.retryAfterMs = options.retryAfterMs;
  }
}

export interface ModelProvider {
  /** "mock" or "anthropic". */
  readonly name: string;
  complete(request: ModelRequest): Promise<ModelResult>;
  /** Many requests at once. The Anthropic provider uses the Batch API at half price. */
  /** Throws a `lost` ModelCallError once the batch may have been submitted, since all of it may be billed. */
  completeMany(requests: ModelRequest[]): Promise<ModelResult[]>;
}

/** A request for something other than an answer, such as a document's rules. It brings its own reply shape and limits. */
export interface StructuredRequest {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  maxOutputTokens: number;
  timeoutMs: number;
  /** What the mock provider replies, so the pipeline runs without a model. */
  standIn: () => unknown;
}

export interface StructuredResult {
  /** The parsed reply, not yet checked against the schema. Undefined when it was cut off or can't be read. It was still paid for. */
  data: unknown;
  usage: Usage;
}

export interface StructuredProvider {
  readonly name: string;
  /** Throws a ModelCallError when no reply came, as `complete` does. */
  structured(request: StructuredRequest): Promise<StructuredResult>;
}

/**
 * JSON schema for the answer, sent as a structured output (`output_config.format`).
 * Sonnet 5.6 rejects forced tool use, so the API constrains the reply to this shape instead.
 */
export const ANSWER_SCHEMA = {
  type: "object",
  properties: {
    answer: { anyOf: [{ type: "string" }, { type: "null" }], description: "The answer in plain, neutral language. Null when escalating." },
    citations: {
      type: "array",
      items: {
        type: "object",
        properties: {
          clause_id: { type: "string", description: "Id of a clause from the context, exactly as given." },
          quote: { type: "string", description: "Text copied character for character from that clause's quote." },
        },
        required: ["clause_id", "quote"],
        additionalProperties: false,
      },
    },
    confidence: { type: "string", enum: ["high", "medium", "low"] },
    escalate: { type: "boolean" },
    escalate_reason: { anyOf: [{ type: "string" }, { type: "null" }] },
  },
  required: ["answer", "citations", "confidence", "escalate", "escalate_reason"],
  additionalProperties: false,
} as const;
