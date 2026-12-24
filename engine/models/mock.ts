import type { AnswerDraft, ModelProvider, ModelRequest, ModelResult, StructuredProvider, StructuredRequest, StructuredResult } from "./types.ts";

const ZERO = { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };

/**
 * A stand-in for the model that never touches the network. It answers from the
 * best-ranked clause, quoting it in full, and cites both sides of a conflict.
 * It exists to exercise the pipeline and the guardrails, not to be smart:
 * a mock eval run shows retrieval and grounding working, not answer quality.
 */
export function mockDraft(request: ModelRequest): AnswerDraft {
  const [top] = request.context;
  if (!top) {
    return { answer: null, citations: [], confidence: "low", escalate: true, escalate_reason: "No clause in the knowledge base covers this question." };
  }
  const cited = [top];
  if (top.conflict) {
    const other = request.context.find((c) => c !== top && c.conflict === top.conflict);
    if (other) cited.push(other);
  }
  const answer =
    cited.length > 1
      ? `The sources disagree. ${cited.map((c) => `${c.title}: "${c.quote}"`).join(" ")}`
      : `${top.title}: "${top.quote}"`;
  return {
    answer,
    citations: cited.map((c) => ({ clause_id: c.id, quote: c.quote })),
    confidence: cited.length > 1 ? "low" : "medium",
    escalate: false,
    escalate_reason: null,
  };
}

export const mockProvider: ModelProvider & StructuredProvider = {
  name: "mock",
  async complete(request: ModelRequest): Promise<ModelResult> {
    return { draft: mockDraft(request), usage: { ...ZERO }, batch: false };
  },
  async completeMany(requests: ModelRequest[]): Promise<ModelResult[]> {
    return requests.map((r) => ({ draft: mockDraft(r), usage: { ...ZERO }, batch: false }));
  },
  async structured(request: StructuredRequest): Promise<StructuredResult> {
    return { data: request.standIn(), usage: { ...ZERO } };
  },
};
