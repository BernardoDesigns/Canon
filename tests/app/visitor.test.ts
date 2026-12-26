/** What the public demo says to someone with a question of their own (docs/specs/live-demo.md), without a browser. */
import { describe, expect, it } from "vitest";
import { demoFailureOf } from "../../components/ask/demo.ts";
import { leadOf, triesOf, visitorFailureOf } from "../../components/ask/visitor.ts";
import type { Result } from "../../lib/kb/client.ts";
import type { ApiError } from "../../lib/kb/types.ts";

const AT = Date.parse("2026-12-26T22:00:00Z");
const MIDNIGHT = Date.parse("2026-12-27T00:00:00Z");
const failed = (status: number, state: ApiError["state"], rest: Partial<ApiError> = {}): Result<never> => ({ ok: false, status, state, error: "The API's own words.", ...rest });

describe("why a visitor's question got no answer", () => {
  it.each([
    ["limit_reached", "You've asked today's 10 questions."],
    ["budget_spent", "The demo has used today's budget for live answers."],
  ] as const)("%s stops every question until midnight UTC", (state, limit) =>
    expect(visitorFailureOf(failed(429, state, { retry_after_seconds: 7200 }), AT)).toMatchObject({ limit, resetsAt: MIDNIGHT }));

  it("live answers that aren't working stop every question, with no time given", () => {
    const failure = visitorFailureOf(failed(503, "live_unavailable"), AT);
    expect(failure).toMatchObject({ limit: "Live answers aren't working right now.", canAskAgain: false });
    expect(failure.resetsAt).toBeUndefined();
  });

  it("nobody is asked to sign in", () => {
    for (const [status, state] of [[401, "signed_out"], [403, "not_allowed"]] as const) {
      const failure = visitorFailureOf(failed(status, state), AT);
      expect(failure).toMatchObject({ why: "The demo has ended. Reload the page.", ended: true });
      expect(failure.signIn).toBeUndefined();
    }
  });

  it("a recorded answer that can't be had says nothing about using up a question, and one's own does", () => {
    const recorded = { question: "Can I return a rug?", as_of: "2026-11-22", recorded: true as const };
    expect(visitorFailureOf(null, AT, recorded)).toEqual(demoFailureOf(null, AT));
    expect(visitorFailureOf(null, AT, { question: "Can I return a rug?" }).why).toContain("it may still count");
  });
});

it("the questions to try are the first five different ones that have an answer", () => {
  const asked = (question: string, escalate = false) => ({ question, escalate, as_of: "2026-11-22", recorded_at: "2026-11-22", conflicts: 0 });
  expect(triesOf({ first: [asked("a"), asked("no", true), asked("b")], rest: [asked("a"), asked("c"), asked("d"), asked("e"), asked("f")] })).toEqual(["a", "b", "c", "d", "e"]);
});

it("a name that ends in s takes an apostrophe only", () => {
  expect([leadOf("Halden Goods"), leadOf("your company")]).toEqual([
    "Ask about Halden Goods' policies. Canon answers only from its documents, and quotes them.",
    "Ask about your company's policies. Canon answers only from its documents, and quotes them.",
  ]);
});
