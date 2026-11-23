import { describe, expect, it } from "vitest";
import { draftOf, params } from "../../engine/models/anthropic.ts";
import { MAX_OUTPUT_TOKENS, MODEL } from "../../engine/models/config.ts";

// Request shape only. Nothing here calls the API.
describe("Anthropic request shape (Sonnet 5.5)", () => {
  const p = params({ system: "s", prompt: "p", context: [] }) as Record<string, unknown>;

  it("never forces a tool, which Sonnet 5.5 rejects with a 400", () => {
    expect(p).not.toHaveProperty("tool_choice");
    expect(p).not.toHaveProperty("tools");
  });

  it("asks for the answer as a structured output with a closed schema", () => {
    const cfg = p.output_config as { format: { type: string; schema: { additionalProperties: boolean } } };
    expect(cfg.format.type).toBe("json_schema");
    expect(cfg.format.schema.additionalProperties).toBe(false);
  });

  it("keeps the pinned model, output cap and lowest thinking setting", () => {
    expect(p.model).toBe(MODEL);
    expect(p.max_tokens).toBe(MAX_OUTPUT_TOKENS);
    expect(p.thinking).toEqual({ type: "between_tools" });
  });
});

describe("reading the model's reply", () => {
  it("parses a JSON answer from the text block, ignoring other blocks", () => {
    const d = draftOf({
      stop_reason: "end_turn",
      content: [{ type: "text", text: '{"answer":"14 days.","citations":[{"clause_id":"x","quote":"y"}],"confidence":"high","escalate":false,"escalate_reason":null}', citations: null }],
    });
    expect(d.draft?.answer).toBe("14 days.");
  });

  it("rejects an extra brace around the JSON, so one in a reason was written by the model", () => {
    const reply = { answer: null, citations: [], confidence: "low", escalate: true, escalate_reason: "Not covered." };
    const read = (...texts: string[]) => draftOf({ stop_reason: "end_turn", content: texts.map((text) => ({ type: "text" as const, text, citations: null })) });
    const json = JSON.stringify(reply);
    expect(read(json.slice(0, 50), json.slice(50)).draft?.escalate_reason).toBe("Not covered.");
    expect(read(`${json}}`)).toMatchObject({ draft: null, unreadable: expect.stringMatching(/couldn't be read/) });
    expect(read(json, "}").draft).toBeNull();
    expect(read(JSON.stringify({ ...reply, escalate_reason: "Not covered.}" })).draft?.escalate_reason).toBe("Not covered.}");
  });

  it("says why a reply is unreadable, and never turns it into an escalation", () => {
    const d = draftOf({ stop_reason: "max_tokens", content: [{ type: "text", text: '{"answer": "cut off', citations: null }] });
    expect(d.draft).toBeNull();
    expect(d.unreadable).toMatch(/max_tokens/);
  });
});
