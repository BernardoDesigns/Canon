/**
 * The answer card's plain logic and its import boundaries
 * (docs/specs/s4a-answer-card.md). The rendered card is checked by
 * tests/storybook/answer-card.spec.ts.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  asOfLabel,
  clauseName,
  conflictMarkers,
  conflictNames,
  conflictShortName,
  ESCALATION_TITLES,
  escalationCause,
  escalationReason,
  groundingText,
  handoffText,
  longDate,
  modelWroteReason,
  policyAge,
  quotedFrom,
  sourcesLine,
  stillDisagree,
} from "../../components/answer/answer.ts";
import { AnswerCard } from "../../components/answer/AnswerCard.tsx";
import { DAILY_BUDGET_REASON } from "../../engine/models/cost.ts";
import { finalize } from "../../engine/respond.ts";
import { UNBREAKABLE_TITLE } from "../../stories/answer/hand-made.ts";
import { mockDraft } from "../../engine/models/mock.ts";
import type { AnswerDraft } from "../../engine/models/types.ts";
import { FIXTURE_TENANTS, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { Answer, OpenConflict } from "../../lib/kb/types.ts";
import * as stories from "../../stories/answer/AnswerCard.stories.tsx";

const ROOT = path.resolve(import.meta.dirname, "../..");

describe("dates", () => {
  it("are written out, in UTC whatever the machine's time zone", () => {
    expect(longDate("2026-01-10")).toBe("January 10, 2026");
    expect(longDate("2026-12-31")).toBe("December 31, 2026");
  });

  it("the date line says As of today for today, and As of with the date for any other day, past or future", () => {
    expect(asOfLabel("2026-01-10", "2026-11-22")).toBe("As of January 10, 2026");
    expect(asOfLabel("2027-03-01", "2026-11-22")).toBe("As of March 1, 2027");
    expect(asOfLabel("2026-11-22", "2026-11-22")).toBe("As of today, November 22, 2026 (UTC)");
  });
});

describe("the line that opens the sources", () => {
  const quote = (id: string, source: string) => ({ clause_id: `t/clauses/${id}@v1`, quote: "", source, sources: [], effective_from: "2026-01-01" });
  const [a, b, c] = [quote("a", "raw/t/one.md#x"), quote("b", "raw/t/two.md"), quote("c", "raw/t/one.md#y")];
  const clash: OpenConflict = { id: "t/conflicts/x", title: "X", kind: "contradiction", between: [a.clause_id, b.clause_id] };

  it("counts documents, and quotes when there are more of them", () => {
    expect(sourcesLine({ conflicts: [], citations: [a] })).toBe("1 source");
    expect(sourcesLine({ conflicts: [], citations: [a, b] })).toBe("2 sources");
    expect(sourcesLine({ conflicts: [], citations: [a, c] })).toBe("2 quotes from 1 source");
  });

  it("always says when sources disagree or a person settled it", () => {
    expect(sourcesLine({ conflicts: [clash], citations: [a, b] })).toBe("2 sources, they disagree");
    expect(sourcesLine({ conflicts: [clash], citations: [a, b, c] })).toBe("3 quotes from 2 sources, some disagree");
    expect(sourcesLine({ conflicts: [clash], citations: [a] })).toBe("1 source, another source disagrees");
    const person = quote("p", "raw/t/answer-x.md");
    const settled = { ...clash, settled_by: person.clause_id };
    expect(sourcesLine({ conflicts: [settled], citations: [person] })).toBe("Settled by a person, two documents still disagree");
    // One that nobody settled is said first.
    expect(sourcesLine({ conflicts: [settled, { ...clash, id: "t/conflicts/y" }], citations: [person, a, b] })).toMatch(/, some disagree$/);
  });
});

describe("a person's answer", () => {
  it("is named by its file, and any other source is quoted as a document", () => {
    expect(quotedFrom("raw/t/2026-12-23/answer-refund-timing.md")).toBe("Answered by a person");
    expect(quotedFrom("raw/t/2026-11-20/terms-of-service.md")).toBe("Quoted from source");
    expect(quotedFrom("raw/t/2026-11-20/faq-answer-list.md")).toBe("Quoted from source");
    expect(quotedFrom(undefined)).toBe("Quoted from source");
  });

  it("counts the documents that still disagree", () => {
    expect(stillDisagree({ between: ["a", "b"] })).toBe("Two documents still disagree");
    expect(stillDisagree({ between: ["a", "b", "c"] })).toBe("3 documents still disagree");
  });
});

describe("clause names", () => {
  it("come from the clause id", () => {
    expect(clauseName("halden-goods/clauses/returns-window@v2")).toBe("Returns window, version 2");
    expect(clauseName("brightwater-labs/clauses/equipment@v1")).toBe("Equipment, version 1");
    expect(clauseName("halden-goods/clauses/returns-window")).toBe("Returns window");
  });

  it("name every clause in the fixtures, with the version the index records", () => {
    for (const tenant of FIXTURE_TENANTS)
      for (const p of fixtures(tenant).index.pages.filter((x) => x.type === "clause")) expect(clauseName(p.id), p.id).toMatch(new RegExp(`^[A-Z].+, version ${p.version}$`));
  });
});

describe("policy age", () => {
  it("has its own wording for many days, one day and zero days", () => {
    expect(policyAge("2026-04-10", "2026-11-22")).toEqual({ text: "Last updated April 10, 2026, 226 days old", old: false });
    expect(policyAge("2026-11-21", "2026-11-22")).toEqual({ text: "Last updated November 21, 2026, 1 day old", old: false });
    expect(policyAge("2026-11-22", "2026-11-22")).toEqual({ text: "Last updated November 22, 2026, the day this answer is for", old: false });
  });

  it("is old over 365 days, not at 365", () => {
    expect(policyAge("2025-11-22", "2026-11-22")).toMatchObject({ text: expect.stringContaining("365 days old"), old: false });
    expect(policyAge("2025-11-21", "2026-11-22")).toEqual({ text: "Old policy: last updated November 21, 2025, 366 days old", old: true });
  });

  it("agrees with the engine's own age on every recorded answer", () => {
    for (const { answer } of FIXTURE_TENANTS.flatMap((t) => fixtures(t).answers)) {
      if (answer.policy_age_days === null) continue;
      const oldest = answer.citations.map((c) => c.effective_from).sort()[0]!;
      expect(policyAge(oldest, answer.as_of).text).toContain(answer.policy_age_days === 0 ? "the day this answer is for" : `${answer.policy_age_days} days old`);
    }
  });
});

describe("grounding text", () => {
  it("has its own wording for many, one and no attempts", () => {
    expect(groundingText({ passed: true, attempts: 1 })).toBe("Passed, 1 attempt");
    expect(groundingText({ passed: true, attempts: 2 })).toBe("Passed, 2 attempts");
    expect(groundingText({ passed: false, attempts: 2 })).toBe("Failed, 2 attempts");
    expect(groundingText({ passed: true, attempts: 0 })).toBe("Not checked");
  });
});

describe("conflict names", () => {
  const conflict = (title: string, ...between: string[]): OpenConflict => ({ id: "t/conflicts/x", title, kind: "contradiction", between });

  it("are the title up to its first colon, or the whole title with none", () => {
    expect(conflictShortName("Refund timing: 10 business days vs 5 days")).toBe("Refund timing");
    expect(conflictShortName("  Return window : refund vs exchange")).toBe("Return window");
    expect(conflictShortName("Refund timing differs between the terms and the shipping page")).toBe("Refund timing differs between the terms and the shipping page");
  });

  it("are the whole made-up unbreakable title, which has no colon", () => {
    expect(conflictShortName(UNBREAKABLE_TITLE)).toBe(UNBREAKABLE_TITLE);
  });

  it("list every conflict a clause is in, in the answer's order, and none for any other clause", () => {
    const conflicts = [conflict("Refund timing: a", "a", "b"), conflict("Other: b", "c", "d"), conflict("Return window: c", "b", "c")];
    expect(conflictNames("b", conflicts)).toEqual(["Refund timing", "Return window"]);
    expect(conflictNames("z", conflicts)).toEqual([]);
  });
});

describe("conflict markers", () => {
  const cite = (...ids: string[]): Answer["citations"] => ids.map((clause_id) => ({ clause_id, quote: "q", source: "s", sources: ["s"], effective_from: "2026-01-01" }));
  const open: OpenConflict = { id: "t/conflicts/x", title: "X", kind: "contradiction", between: ["t/clauses/a@v1", "t/clauses/b@v1"] };
  const both = (...conflicts: OpenConflict[]) => ({ "Sources disagree": conflicts, "Another source disagrees": [] });
  const oneSide = (...conflicts: OpenConflict[]) => ({ "Sources disagree": [], "Another source disagrees": conflicts });

  it("say the sources disagree when two or more different clauses of one conflict are cited", () => {
    expect(conflictMarkers({ citations: cite("t/clauses/a@v1", "t/clauses/b@v1"), conflicts: [open] })).toEqual(both(open));
    const three = cite("t/clauses/c@v1", "t/clauses/b@v1", "t/clauses/a@v1");
    expect(conflictMarkers({ citations: three, conflicts: [open] })).toEqual(both(open));
  });

  it("say another source disagrees when one side is cited, once or twice", () => {
    expect(conflictMarkers({ citations: cite("t/clauses/a@v1", "t/clauses/c@v1"), conflicts: [open] })).toEqual(oneSide(open));
    expect(conflictMarkers({ citations: cite("t/clauses/a@v1", "t/clauses/a@v1"), conflicts: [open] })).toEqual(oneSide(open));
  });

  it("never leave a listed conflict unmarked, even one the answer cites no side of", () => {
    expect(conflictMarkers({ citations: cite("t/clauses/z@v1"), conflicts: [open] })).toEqual(oneSide(open));
  });

  it("never add up sides from two different conflicts, or count a side listed twice", () => {
    const one = { ...open, between: ["t/clauses/a@v1", "t/clauses/c@v1"] };
    const two = { ...open, between: ["t/clauses/b@v1", "t/clauses/d@v1"] };
    const twice = { ...open, between: ["t/clauses/a@v1", "t/clauses/a@v1"] };
    const citations = cite("t/clauses/a@v1", "t/clauses/b@v1");
    expect(conflictMarkers({ citations, conflicts: [one, two, twice] })).toEqual(oneSide(one, two, twice));
  });

  it("keep both kinds when an answer lists both", () => {
    const other = { ...open, id: "t/conflicts/y", between: ["t/clauses/c@v1", "t/clauses/d@v1"] };
    expect(conflictMarkers({ citations: cite("t/clauses/a@v1", "t/clauses/b@v1", "t/clauses/c@v1"), conflicts: [other, open] })).toEqual({
      "Sources disagree": [open],
      "Another source disagrees": [other],
    });
  });

  it("leave out one that a quoted answer from a person settles, and keep it when that answer isn't quoted", () => {
    const settled = { ...open, settled_by: "t/clauses/p@v1" };
    expect(conflictMarkers({ citations: cite("t/clauses/p@v1"), conflicts: [settled] })).toEqual(both());
    expect(conflictMarkers({ citations: cite("t/clauses/a@v1"), conflicts: [settled] })).toEqual(oneSide(settled));
  });

  it("ignore the answer's wording and confidence", () => {
    const refund = fixtures("halden-goods").answers.find((e) => e.question.startsWith("How long does it take to get my refund") && e.as_of === "2026-11-22")!.answer;
    expect(refund.answer).toContain("The sources disagree");
    expect(conflictMarkers({ ...refund, conflicts: [] })).toEqual(both());
  });

  it("every recorded answer that lists a conflict shows it, and its quotes say Conflicting; every other shows nothing", () => {
    for (const { answer } of FIXTURE_TENANTS.flatMap((t) => fixtures(t).answers)) {
      const html = renderToStaticMarkup(createElement(AnswerCard, { answer, today: "2026-11-22" }));
      for (const { title } of answer.conflicts) expect(html, answer.question).toContain(title);
      const inConflict = answer.citations.filter((c) => answer.conflicts.some((x) => x.between.includes(c.clause_id)));
      expect(html.match(/>Conflicting: /g) ?? [], answer.question).toHaveLength(inConflict.length);
      const settled = answer.conflicts.filter((x) => x.settled_by);
      expect(/Settled by a person, two documents still disagree/.test(html), answer.question).toBe(settled.length > 0);
      expect(/, (they|some) disagree|another source disagrees/.test(html), answer.question).toBe(answer.conflicts.length > settled.length);
    }
  });

  it("never show on an escalated card, even one that lists a conflict", () => {
    const escalated = fixtures("halden-goods").answers.find((e) => e.answer.escalate)!.answer;
    const html = renderToStaticMarkup(createElement(AnswerCard, { answer: { ...escalated, conflicts: [open] }, today: "2026-11-22" }));
    expect(html).toContain(ESCALATION_TITLES.noClause.replace("'", "&#x27;"));
    expect(html).not.toMatch(/they disagree|some disagree|another source disagrees|Conflicting/);
  });
});

describe("escalation", () => {
  const usage = { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
  const base = { tenant: "t", question: "Why?", asOf: "2026-11-22", context: [], openConflicts: [], usage, batch: false };
  const modelEscalates: AnswerDraft = { answer: null, citations: [], confidence: "low", escalate: true, escalate_reason: "No clause covers it." };
  // Built by the engine's own finalize(), so a change there shows up here.
  const noClause = finalize({ ...base, draft: modelEscalates, problems: [], attempts: 1, provider: "anthropic" });
  const failedCheck = finalize({ ...base, draft: { ...modelEscalates, escalate: false, answer: "Yes." }, problems: ["Not verbatim."], attempts: 2, provider: "anthropic" });
  const budget = finalize({ ...base, draft: null, problems: [], attempts: 0, provider: "anthropic", escalateReason: DAILY_BUDGET_REASON });
  const budgetOnRetry = finalize({ ...base, draft: null, problems: [], attempts: 1, provider: "anthropic", escalateReason: DAILY_BUDGET_REASON });
  const mock = finalize({ ...base, draft: mockDraft({ system: "", prompt: "", context: [] }), problems: [], attempts: 1, provider: "mock" });
  const notInDemo = { ...noClause, provider: "replay", grounding: { passed: true, attempts: 0, problems: [] } };

  it("reads the cause from how the engine leaves each case", () => {
    expect(escalationCause(noClause)).toBe("noClause");
    expect(escalationCause(failedCheck)).toBe("failedCheck");
    expect(escalationCause(budget)).toBe("dailyBudget");
    expect(escalationCause(budgetOnRetry)).toBe("dailyBudget");
    expect(escalationCause(mock)).toBe("noClause");
    expect(escalationCause(notInDemo)).toBe("notInDemo");
  });

  it("lib/kb/demo.ts still marks a miss with the replay provider", () => {
    expect(readFileSync(path.join(ROOT, "lib/kb/demo.ts"), "utf8")).toMatch(/replay: \{ replayed: false[\s\S]*\}/);
    expect(readFileSync(path.join(ROOT, "lib/kb/demo.ts"), "utf8")).toContain('provider: "replay"');
  });

  it("every cause has its own title", () => {
    expect(new Set(Object.values(ESCALATION_TITLES)).size).toBe(4);
  });

  it("only a model's own reason counts as model-written", () => {
    expect(modelWroteReason(noClause)).toBe(true);
    for (const a of [failedCheck, budget, budgetOnRetry, mock, notInDemo, { ...noClause, escalate_reason: null }]) expect(modelWroteReason(a)).toBe(false);
  });

  it("every recorded escalation is a model's 'no clause'", () => {
    const recorded = FIXTURE_TENANTS.flatMap((t) => fixtures(t).answers).map((e) => e.answer).filter((a) => a.escalate);
    expect(recorded.length).toBeGreaterThan(0);
    for (const a of recorded) expect([escalationCause(a), modelWroteReason(a)]).toEqual(["noClause", true]);
  });

  it("hands off the question, the as-of date and the reason", () => {
    expect(handoffText(noClause)).toBe("Question: Why?\nAs of: November 22, 2026\nReason: No clause covers it.");
    expect(escalationReason({ escalate_reason: null })).toMatch(/^No reason was given/);
    expect(escalationReason({ escalate_reason: "" })).toMatch(/^No reason was given/);
  });
});

describe("answer card stories", () => {
  const answers = Object.entries(stories).flatMap(([name, story]) => ("args" in story && "answer" in story.args! ? [[name, story.args.answer as Answer] as const] : []));

  it.each(answers)("%s cites and lists only clauses in force on its as-of date", (_, answer) => {
    const clauses = new Map(fixtures(answer.tenant).index.pages.map((p) => [p.id, p]));
    // Stories date the newest recordings November 22, 2026. The person's answer came a month later, so those list it among the clauses given.
    const given = answer.context_ids.filter((id) => id !== "halden-goods/clauses/refund-timing-answer@v1");
    const notInForce = [...answer.citations.map((c) => c.clause_id), ...given].filter((id) => {
      const { effective_from, effective_to } = clauses.get(id) ?? {};
      return !effective_from || effective_from > answer.as_of || (effective_to && effective_to < answer.as_of);
    });
    expect(notInForce).toEqual([]);
  });

  it("says in its visible name when a card of conflicts is hand-made", () => {
    for (const story of [stories.AnsweredMixedQuotes, stories.AnsweredAnotherSourceDisagrees, stories.AnsweredSeveralConflicts])
      expect(story.name).toMatch(/ \(hand-made\)$/);
  });

  it("shows the engine's own daily budget wording", () => {
    expect(stories.EscalatedDailyBudget.args?.answer?.escalate_reason).toBe(DAILY_BUDGET_REASON);
  });

  it("finds every story's answer", () => {
    expect(answers.map(([name]) => name)).toEqual(Object.keys(stories).filter((name) => name !== "default"));
  });
});

describe("answer card boundaries", () => {
  const dir = path.join(ROOT, "components/answer");
  const files = readdirSync(dir).map((f) => ({ f, src: readFileSync(path.join(dir, f), "utf8") }));

  it("runs nothing from the engine, auth or lib/kb, and fetches nothing", () => {
    const hits = files.filter(({ src }) => /\bfetch\s*\(|\bkbClient\b|useKbClient/.test(src) || /import\s+(?!type\b)[^;]*from\s+"[^"]*(engine|auth|lib\/kb)\//.test(src));
    expect(hits.map((h) => h.f)).toEqual([]);
  });

  // The alignment rule's own measured sizes live in its partial, not in the tokens
  // (docs/specs/icon-label-alignment.md, criterion 13). A colour never does.
  const RAW_COLOR = /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i;
  const RAW_SIZE = /\d(px|rem|em)\b/i;
  const code = (src: string) => src.replace(/\/\/.*$/gm, "");

  it("styles hold no raw colors or sizes, and nothing is styled inline", () => {
    for (const { f, src } of files) {
      if (f.endsWith(".scss")) {
        expect(code(src), f).not.toMatch(RAW_COLOR);
        if (f !== "_alignment.scss") expect(code(src), f).not.toMatch(RAW_SIZE);
      } else expect(src, f).not.toMatch(/style=\{/);
    }
  });

  it("the colour guard would fail on a raw colour in the alignment partial", () => {
    const partial = files.find(({ f }) => f === "_alignment.scss")!.src;
    for (const colour of ["#fff", "#1a2b3c", "rgb(0 0 0)", "rgba(0, 0, 0, 0.5)", "hsl(10 20% 30%)", "oklch(60% 0.1 200)"]) {
      expect(code(`${partial}\n.x { color: ${colour}; }`), colour).toMatch(RAW_COLOR);
    }
    expect(code(partial)).not.toMatch(RAW_COLOR);
  });
});
