/** A clause as the model sees it. */
export interface ContextClause {
  id: string;
  title: string;
  quote: string;
  source: string;
  effective_from: string;
  effective_to: string | null;
  conflict?: string; // conflict page id when this clause is disputed
}

export interface ModelRequest {
  system: string;
  prompt: string;
  /** The structured context behind the prompt, so the mock provider can answer without a model. */
  context: ContextClause[];
}

/** What the model returns through the forced `answer` tool. */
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
  draft: AnswerDraft;
  usage: Usage;
  batch: boolean;
}

export interface ModelProvider {
  /** "mock" or "anthropic". */
  readonly name: string;
  complete(request: ModelRequest): Promise<ModelResult>;
  /** Many requests at once. The Anthropic provider uses the Batch API at half price. */
  completeMany(requests: ModelRequest[]): Promise<ModelResult[]>;
}

/** JSON schema for the forced `answer` tool. */
export const ANSWER_TOOL = {
  name: "answer",
  description: "Return the answer to the question, citing clause quotes verbatim, or escalate.",
  input_schema: {
    type: "object" as const,
    properties: {
      answer: { type: ["string", "null"], description: "The answer in plain, neutral language. Null when escalating." },
      citations: {
        type: "array",
        items: {
          type: "object",
          properties: {
            clause_id: { type: "string", description: "Id of a clause from the context, exactly as given." },
            quote: { type: "string", description: "Text copied character for character from that clause's quote." },
          },
          required: ["clause_id", "quote"],
        },
      },
      confidence: { type: "string", enum: ["high", "medium", "low"] },
      escalate: { type: "boolean" },
      escalate_reason: { type: ["string", "null"] },
    },
    required: ["answer", "citations", "confidence", "escalate", "escalate_reason"],
  },
};
