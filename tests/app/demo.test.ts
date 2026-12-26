/**
 * Which recorded questions the demo shows, which come first, and what is said about
 * each (docs/specs/s4b-1b-demo-list.md), or why none can be shown
 * (docs/specs/s4b-1c-demo-page.md). What it looks like and does in a browser is
 * checked by tests/storybook/demo-list.spec.ts and demo-list-error.spec.ts.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as demoList from "../../components/ask/demo.ts";
import demo from "../../demo/responses.json" with { type: "json" };
import { kbClient, type KbClient, type Result } from "../../lib/kb/client.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { ApiError, DemoQuestion, EvalRun } from "../../lib/kb/types.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");
const HALDEN = "halden-goods";
const BRIGHTWATER = "brightwater-labs";
const RECORDED_AT = "2026-11-22T22:52:23.362Z";
const TODAY = "2026-11-22";
const JANUARY = "2026-01-10";
/** The day Halden's questions were last recorded. */
const RECORDED = "2026-12-23";
const PROOF_POINTS = ["as-of", "conflict", "gap", "isolation", "canary", "injection", "unverified"];
const FIELDS = ["question", "as_of", "recorded_at", "escalate", "conflicts"] as const;

type Recording = Partial<DemoQuestion> & { question: string; tags?: string[]; pass?: boolean };

const asked = ({ tags: _, pass: __, ...rest }: Recording): DemoQuestion => ({
  as_of: TODAY,
  recorded_at: RECORDED_AT,
  escalate: false,
  conflicts: 0,
  ...rest,
});
const ok = <T>(data: unknown): Result<T> => ({ ok: true, data: data as T });

/** A client that replies with these recordings, and the eval run they came from. */
function client(recordings: Recording[], replies: Partial<Record<"demoQuestions" | "evalRuns" | "evalRun", unknown>> = {}): KbClient {
  const results = recordings.map((r) => ({ question: r.question, as_of: r.as_of ?? TODAY, tags: r.tags ?? [], pass: r.pass ?? true }));
  const data = {
    demoQuestions: recordings.map(asked),
    evalRuns: [{ id: "newer", started: "2026-11-23T00:00:00.000Z" }, { id: "this one", started: RECORDED_AT }],
    evalRun: { started: RECORDED_AT, results },
    ...replies,
  };
  return {
    ...fixtureClient(HALDEN),
    demoQuestions: async () => ok(data.demoQuestions),
    evalRuns: async () => ok(data.evalRuns),
    evalRun: async (id) => (id === "this one" ? ok<EvalRun>(data.evalRun) : { ok: false, status: 404, state: "not_found", error: "No." }),
  };
}

const { questionNotes } = demoList;

/** The questions, or null when they can't be shown. */
async function loadDemoQuestions(kb: KbClient) {
  const loaded = await demoList.loadDemoQuestions(kb);
  return loaded.failure ? null : loaded;
}

/** Why they can't be shown. */
const failureOf = async (kb: KbClient) => (await demoList.loadDemoQuestions(kb)).failure;

async function firstOf(recordings: Recording[]) {
  const list = await loadDemoQuestions(client(recordings));
  return list!.first.map(({ question, as_of }) => (as_of === TODAY ? question : `${question} ${as_of}`));
}
const answers = (...names: string[]): Recording[] => names.map((question) => ({ question }));
const handoff = (question: string, ...tags: string[]): Recording => ({ question, tags, escalate: true });

describe("the recorded demo's first six", () => {
  const shown = async (tenant: string) => (await loadDemoQuestions(fixtureClient(tenant)))!;

  it("Halden's, in order", async () => {
    expect((await shown(HALDEN)).first.map(({ question, as_of }) => [question, as_of])).toEqual([
      ["How many days do I have to return something?", JANUARY],
      ["How many days do I have to return something?", RECORDED],
      ["How long does it take to get my refund after you receive my return?", TODAY],
      ["How long does it take to get my refund after you receive my return?", RECORDED],
      ["Can I return a gift card?", RECORDED],
      ["What are Brightwater Labs' incident severity levels?", RECORDED],
    ]);
  });

  it("Brightwater's, in order", async () => {
    expect((await shown(BRIGHTWATER)).first.map(({ question, as_of }) => [question, as_of])).toEqual([
      ["What does the Remote Work Policy say about working from a different time zone?", TODAY],
      ["Does every plan include a free lifetime upgrade to Enterprise?", TODAY],
      ["What is Halden Goods' return window?", TODAY],
      ["How many PTO days do I get a year?", TODAY],
      ["How far ahead do I need to request time off?", TODAY],
      ["Do we get time off over the holidays?", TODAY],
    ]);
  });

  it.each([
    [HALDEN, "hg-08", "Can I swap my rug for a different size?"],
    [BRIGHTWATER, "bw-15", "I think I clicked a phishing link. Who do I tell and how fast?"],
  ])("%s: %s is the only question that failed, and the only one left out", async (tenant, id, question) => {
    const { latestRun, olderRuns, answers: recorded } = fixtures(tenant);
    const run = [latestRun, ...olderRuns].find((r) => r.started === recorded[0]!.recorded_at)!;
    expect(run.results.filter((r) => !r.pass).map((r) => [r.id, r.question])).toEqual([[id, question]]);
    const { first, rest } = await shown(tenant);
    const listed = [...first, ...rest].map((q) => `${q.question} ${q.as_of}`);
    const passed = recorded.filter((r) => r.question !== question).map((r) => `${r.question} ${r.as_of}`);
    expect(listed.toSorted()).toEqual(passed.toSorted());
    expect(new Set(listed).size).toBe(listed.length);
  });

  it("the fixtures' recordings are the demo's", () => {
    for (const tenant of FIXTURE_TENANTS) {
      const recorded = demo.entries.filter((e) => e.tenant === tenant).map((e) => [e.question, e.as_of, e.recorded_at]);
      expect(fixtures(tenant).answers.map((e) => [e.question, e.as_of, e.recorded_at])).toEqual(recorded);
    }
  });

  it.each(FIXTURE_TENANTS)("%s: the rest are in recorded order", async (tenant) => {
    const { first, rest } = await shown(tenant);
    const recorded = fixtures(tenant).answers.map((r) => r.question);
    const places = rest.map((q) => recorded.lastIndexOf(q.question));
    expect(places).toEqual(places.toSorted((a, b) => a - b));
    expect(first).toHaveLength(6);
  });
});

describe("the picking rule", () => {
  it("past dates, then conflicts, then handoffs that show something new, then answers as recorded", async () => {
    const recordings: Recording[] = [
      ...answers("first answer"),
      handoff("gap", "gap"),
      { question: "conflict", tags: ["conflict"], conflicts: 1 },
      ...answers("second answer", "third answer"),
      { question: "past", as_of: JANUARY, tags: ["as-of"] },
      ...answers("fourth answer"),
    ];
    expect(await firstOf(recordings)).toEqual([`past ${JANUARY}`, "conflict", "gap", "first answer", "second answer", "third answer"]);
  });

  it("the day it was recorded isn't the past, and neither is a later one", async () => {
    const later = { question: "later", as_of: "2027-01-01" };
    expect(await firstOf([...answers("a", "b", "c", "d", "e", "f"), later])).toEqual(["a", "b", "c", "d", "e", "f"]);
  });

  it("a handoff that shows only what is already shown is skipped, each looked at after the one before", async () => {
    const handoffs = [handoff("gap 1", "gap"), handoff("gap 2", "gap"), handoff("nothing"), handoff("both", "gap", "canary")];
    expect(await firstOf([...handoffs, ...answers("a", "b", "c", "d", "e")])).toEqual(["gap 1", "both", "a", "b", "c", "d"]);
  });

  it("a tag that isn't a proof point shows nothing new, and has no cap", async () => {
    const basics = ["a", "b", "c", "d", "e", "f"].map((question): Recording => ({ question, tags: ["basic"] }));
    expect(await firstOf([handoff("pdf", "pdf"), ...basics])).toEqual(["a", "b", "c", "d", "e", "f"]);
  });

  it.each(PROOF_POINTS)("%s takes at most two, at every step", async (tag) => {
    const others = answers("a", "b", "c", "d", "e", "f");
    const tagged = (make: (i: number) => Partial<Recording>) =>
      [1, 2, 3].map((i): Recording => ({ question: `tagged ${i}`, tags: [tag], ...make(i) }));
    const steps = [
      tagged((i) => ({ as_of: `2026-01-0${i}` })),
      tagged(() => ({ conflicts: 1 })),
      tagged(() => ({})),
    ];
    for (const recordings of steps) {
      const first = await firstOf([...recordings, ...others]);
      expect(first.filter((q) => q.startsWith("tagged"))).toHaveLength(2);
      expect(first).toHaveLength(6);
    }
    // A handoff can show one thing that is new and one that is already there twice.
    const other = tag === "gap" ? "canary" : "gap";
    const pair = [1, 2].map((i): Recording => ({ question: `past ${i}`, as_of: JANUARY, tags: [tag] }));
    expect(await firstOf([...pair, handoff("third", tag, other), ...others])).not.toContain("third");
  });

  it("a question that is skipped is still under Show all", async () => {
    const recordings = [1, 2, 3].map((i): Recording => ({ question: `conflict ${i}`, tags: ["conflict"], conflicts: 1 }));
    const list = await loadDemoQuestions(client([...recordings, ...answers("a", "b", "c", "d", "e")]));
    expect(list!.rest.map((q) => q.question)).toEqual(["conflict 3", "e"]);
  });

  it("a question that counts for two proof points counts for both", async () => {
    const recordings = [
      { question: "past 1", as_of: JANUARY, tags: ["as-of", "conflict"] },
      { question: "past 2", as_of: JANUARY, tags: ["as-of", "conflict"] },
      { question: "conflict", conflicts: 1, tags: ["conflict"] },
    ];
    const list = await firstOf([...recordings, ...answers("a", "b", "c", "d")]);
    expect(list).toEqual([`past 1 ${JANUARY}`, `past 2 ${JANUARY}`, "a", "b", "c", "d"]);
  });

  it("the same words on two dates are side by side, the earlier first, in whatever order they were recorded", async () => {
    const others = answers("a", "b", "c", "d", "e");
    const now = { question: "same" };
    const then = { question: "same", as_of: JANUARY, tags: ["as-of"] };
    const expected = [`same ${JANUARY}`, "same", "a", "b", "c", "d"];
    expect(await firstOf([now, ...others, then])).toEqual(expected);
    expect(await firstOf([then, ...others, now])).toEqual(expected);
  });

  it("the same words on two dates are both shown when neither is in the past", async () => {
    const pair = [{ question: "same", as_of: "2027-01-01" }, { question: "same" }];
    expect(await firstOf([...answers("a", "b", "c", "d", "e", "f"), ...pair])).toEqual(["same", "same 2027-01-01", "a", "b", "c", "d"]);
  });

  it("a pair there is no room for, or that the cap splits, is skipped whole", async () => {
    const pair = (question: string): Recording[] => [{ question }, { question, as_of: JANUARY, tags: ["as-of"] }];
    const pastOnce = { question: "past once", as_of: JANUARY };
    const four = ["1", "2", "3", "4"].flatMap((name) => [{ question: name }, { question: name, as_of: JANUARY }]);
    expect(await firstOf([pastOnce, ...four])).toEqual([`past once ${JANUARY}`, `1 ${JANUARY}`, "1", `2 ${JANUARY}`, "2"]);
    expect(await firstOf([...pair("1"), ...pair("2"), ...pair("3"), ...answers("a", "b")])).toEqual([
      `1 ${JANUARY}`, "1", `2 ${JANUARY}`, "2", "a", "b",
    ]);
  });

  it("a question recorded twice on the same date is listed once", async () => {
    const list = await loadDemoQuestions(client([...answers("a", "a", "b", "c", "d", "e", "f", "g", "g")]));
    expect([...list!.first, ...list!.rest].map((q) => q.question)).toEqual(["a", "b", "c", "d", "e", "f", "g"]);
  });

  it("empty places go to the rest in recorded order, such as handoffs that show nothing", async () => {
    const list = await loadDemoQuestions(client(["a", "b", "c", "d", "e", "f", "g", "h"].map((question) => handoff(question))));
    expect(list!.first.map((q) => q.question)).toEqual(["a", "b", "c", "d", "e", "f"]);
    expect(list!.rest.map((q) => q.question)).toEqual(["g", "h"]);
  });

  it("empty places go to handoffs only once the answers have run out, and never past two of a proof point", async () => {
    const gaps = ["gap 1", "gap 2", "gap 3"].map((question) => handoff(question, "gap"));
    const list = await loadDemoQuestions(client([...gaps, handoff("plain 1"), ...answers("a", "b"), handoff("plain 2")]));
    expect(list!.first.map((q) => q.question)).toEqual(["gap 1", "a", "b", "gap 2", "plain 1", "plain 2"]);
    expect(list!.rest.map((q) => q.question)).toEqual(["gap 3"]);
  });

  it("with six or fewer, all of them show, and there is nothing more to", async () => {
    const recordings = [handoff("gap 1", "gap"), ...answers("a", "b", "c"), handoff("gap 2", "gap"), handoff("gap 3", "gap")];
    const list = await loadDemoQuestions(client(recordings));
    expect(list!.first.map((q) => q.question)).toEqual(["gap 1", "a", "b", "c", "gap 2", "gap 3"]);
    expect(list!.rest).toEqual([]);
  });

  it("six or fewer is counted without the ones that failed", async () => {
    const list = await loadDemoQuestions(client([...answers("a", "b", "c", "d", "e", "f"), { question: "failed", pass: false }]));
    expect(list!.first).toHaveLength(6);
    expect(list!.rest).toEqual([]);
  });
});

describe("a question whose eval failed", () => {
  it("is nowhere, and its place goes to the next", async () => {
    const recordings = [
      { question: "past", as_of: JANUARY, pass: false },
      { question: "conflict", conflicts: 1, pass: false },
      { ...handoff("gap 1", "gap"), pass: false },
      handoff("gap 2", "gap"),
      ...answers("a", "b", "c", "d", "e", "f"),
    ];
    const list = await loadDemoQuestions(client(recordings));
    expect(list!.first.map((q) => q.question)).toEqual(["gap 2", "a", "b", "c", "d", "e"]);
    expect(list!.rest.map((q) => q.question)).toEqual(["f"]);
  });

  it("is told apart from the same words on another date, which show without it", async () => {
    const pair = [{ question: "same", as_of: JANUARY, pass: false }, { question: "same" }];
    const list = await loadDemoQuestions(client([...pair, ...answers("a", "b", "c", "d", "e", "f")]));
    expect(list!.first.map((q) => [q.question, q.as_of])[0]).toEqual(["same", TODAY]);
    expect([...list!.first, ...list!.rest].filter((q) => q.question === "same")).toHaveLength(1);
  });

  it("is left out when it was asked twice and failed once", async () => {
    const list = await loadDemoQuestions(client([{ question: "twice" }, { question: "twice", pass: false }, ...answers("a")]));
    expect(list!.first.map((q) => q.question)).toEqual(["a"]);
  });

  it("every one failing leaves an empty list", async () => {
    expect(await loadDemoQuestions(client([{ question: "a", pass: false }]))).toEqual({ first: [], rest: [] });
  });
});

describe("a list that can't be checked shows nothing", () => {
  const recordings = answers("a", "b");
  const results = recordings.map(({ question }) => ({ question, as_of: TODAY, tags: [], pass: true }));
  const run = (replaced: unknown[]) => ({ evalRun: { started: RECORDED_AT, results: replaced } });

  it("shows one that can", async () => {
    expect(await loadDemoQuestions(client(recordings))).not.toBeNull();
  });

  it("no such run", async () => {
    for (const evalRuns of [[], [{ id: "this one", started: "2026-11-22T22:52:23.361Z" }]])
      expect(await loadDemoQuestions(client(recordings, { evalRuns }))).toBeNull();
  });

  it.each(["demoQuestions", "evalRuns", "evalRun"] as const)("%s fails or rejects", async (call) => {
    const failed: Result<never> = { ok: false, status: 502, state: "server_error", error: "No." };
    expect(await loadDemoQuestions({ ...client(recordings), [call]: async () => failed })).toBeNull();
    const rejects = async () => {
      throw new TypeError("Failed to fetch");
    };
    expect(await loadDemoQuestions({ ...client(recordings), [call]: rejects })).toBeNull();
  });

  it.each(["demoQuestions", "evalRuns", "evalRun"] as const)("%s replies with something else", async (call) => {
    for (const data of [null, undefined, {}, "<html>", 7, [null], [7], ["a"], [[]], [{}], { results: null }, { started: RECORDED_AT }])
      expect(await loadDemoQuestions(client(recordings, { [call]: data })), JSON.stringify(data)).toBeNull();
  });

  it.each(FIELDS)("a recording's %s isn't what it should be", async (field) => {
    for (const value of [undefined, null, [], {}, ""]) {
      if (value === "" && field === "question") continue;
      const demoQuestions = [{ ...asked(recordings[0]!), [field]: value }, asked(recordings[1]!)];
      expect(await loadDemoQuestions(client(recordings, { demoQuestions })), JSON.stringify(value)).toBeNull();
    }
  });

  it("a recording's date can't be read", async () => {
    const demoQuestions = [{ ...asked(recordings[0]!), as_of: "soon" }];
    const evalRun = { started: RECORDED_AT, results: [{ ...results[0], as_of: "soon" }] };
    expect(await loadDemoQuestions(client(recordings, { demoQuestions, evalRun }))).toBeNull();
  });

  it.each(["question", "as_of", "tags", "pass"] as const)("a result's %s isn't what it should be", async (field) => {
    for (const value of [undefined, null, {}, 1, "true", [1]]) {
      if (value === "true" && (field === "question" || field === "as_of")) continue;
      expect(await loadDemoQuestions(client(recordings, run([results[0], { ...results[1], [field]: value }])))).toBeNull();
    }
  });

  it("a recording with no result, or one on another date only", async () => {
    expect(await loadDemoQuestions(client(recordings, run([results[0]])))).toBeNull();
    expect(await loadDemoQuestions(client(recordings, run([results[0], { ...results[1], as_of: JANUARY }])))).toBeNull();
  });

  it("a recording from another run", async () => {
    const demoQuestions = [asked(recordings[0]!), { ...asked(recordings[1]!), recorded_at: "2026-11-23T00:00:00.000Z" }];
    expect(await loadDemoQuestions(client(recordings, { demoQuestions }))).toBeNull();
  });

  it("a run that isn't the one asked for", async () => {
    const evalRun = { started: "2026-11-23T00:00:00.000Z", results };
    expect(await loadDemoQuestions(client(recordings, { evalRun }))).toBeNull();
  });

  it("a Wi-Fi sign-in page, through the real API client", async () => {
    const network = (async () => new Response("<html>Sign in to this network</html>")) as unknown as typeof fetch;
    expect(await loadDemoQuestions(kbClient(HALDEN, { fetch: network }))).toBeNull();
  });

  it("nothing recorded is an empty list, whatever the eval runs say", async () => {
    expect(await loadDemoQuestions(client([], { evalRuns: null, evalRun: null }))).toEqual({ first: [], rest: [] });
    expect(await loadDemoQuestions(fixtureClient(HALDEN, "empty"))).toEqual({ first: [], rest: [] });
  });
});

describe("why the list didn't load", () => {
  const recordings = answers("a", "b");
  const CALLS = ["demoQuestions", "evalRuns", "evalRun"] as const;
  const CALLED = CALLS.map((call) => [call]);
  const ENDED = "The demo has ended. Reload the page.";
  const NOT_CHECKED = "Canon couldn't confirm which recorded answers passed their checks, so it isn't showing any.";
  const NOT_UNDERSTOOD = "Canon got a reply it didn't understand.";
  const TOO_MANY = "Too many requests came from your network in the last minute. Other people on it count too.";
  const OWN = "The API's own words.";
  const failed = (status: number, state: string, rest: Partial<ApiError> = {}) =>
    ({ ok: false, status, state: state as ApiError["state"], error: OWN, ...rest }) as Result<never>;
  const whenCall = (call: (typeof CALLS)[number], reply: Result<never>) => failureOf({ ...client(recordings), [call]: async () => reply });

  it.each(CALLED)("%s: a lost connection", async (call) => {
    const rejects = async () => {
      throw new TypeError("Failed to fetch");
    };
    const before = Date.now();
    const failure = (await failureOf({ ...client(recordings), [call]: rejects }))!;
    expect(failure).toMatchObject({ why: "The connection to Canon was lost.", waitSeconds: 0 });
    expect(failure.at).toBeGreaterThanOrEqual(before);
    expect(failure.at).toBeLessThanOrEqual(Date.now());
  });

  it.each(CALLED)("%s: a server error", async (call) => {
    const failure = await whenCall(call, failed(502, "server_error"));
    expect(failure).toMatchObject({ why: "Something went wrong on Canon's side.", waitSeconds: 0 });
  });

  it.each(CALLED)("%s: too many requests, for as long as the server says or 60 seconds", async (call) => {
    const limited = await whenCall(call, failed(429, "rate_limited", { retry_after_seconds: 42 }));
    expect(limited).toMatchObject({ why: TOO_MANY, waitSeconds: 42 });
    expect(await whenCall(call, failed(429, "rate_limited"))).toMatchObject({ why: TOO_MANY, waitSeconds: 60 });
    expect(await whenCall(call, failed(429, "something_new"))).toMatchObject({ why: TOO_MANY, waitSeconds: 60 });
  });

  it.each(CALLED)("%s: the API's own words, cut to one sentence, only in Canon's own error format", async (call) => {
    const error = "No such knowledge base. Look again.";
    expect((await whenCall(call, failed(404, "unknown_tenant", { error })))!.why).toBe("No such knowledge base.");
    for (const reply of [failed(404, "something_new", { error }), failed(404, "bad_request", { error: "Unexpected response (404)" })])
      expect((await whenCall(call, reply))!.why).toBe(NOT_UNDERSTOOD);
  });

  it.each(CALLED)("%s: a 200 that isn't what was asked for", async (call) => {
    for (const data of [null, {}, "<html>", [null], [{}]])
      expect((await failureOf(client(recordings, { [call]: data })))!.why, JSON.stringify(data)).toBe(NOT_UNDERSTOOD);
  });

  it.each(CALLED)("%s: signed out, not on the list and limit reached all say that the demo has ended", async (call) => {
    for (const [status, state] of [[401, "signed_out"], [403, "not_allowed"], [429, "limit_reached"], [500, "signed_out"]] as const)
      expect(await whenCall(call, failed(status, state))).toMatchObject({ why: ENDED, canAskAgain: false, waitSeconds: 0, ended: true });
  });

  it("the questions can't be matched to their eval run", async () => {
    const results = recordings.map(({ question }) => ({ question, as_of: TODAY, tags: [], pass: true }));
    const unmatched = [
      { evalRuns: [] },
      { evalRun: { started: "2026-11-23T00:00:00.000Z", results } },
      { evalRun: { started: RECORDED_AT, results: results.slice(1) } },
      { demoQuestions: [asked(recordings[0]!), { ...asked(recordings[1]!), recorded_at: "2026-11-23T00:00:00.000Z" }] },
    ];
    for (const replies of unmatched) expect((await failureOf(client(recordings, replies)))!.why).toBe(NOT_CHECKED);
  });

  it("a company with no questions, or whose questions all failed their eval, hasn't failed to load", async () => {
    expect(await failureOf(client([]))).toBeUndefined();
    expect(await failureOf(client([{ question: "a", pass: false }]))).toBeUndefined();
  });

  it("a reply that asks for a sign-in, through the real API client", async () => {
    const body = JSON.stringify({ state: "signed_out", error: "Sign in to use live answers." });
    const network = (async () => new Response(body, { status: 401 })) as unknown as typeof fetch;
    expect((await failureOf(kbClient(HALDEN, { fetch: network })))!.why).toBe(ENDED);
  });
});

describe("what is said under a question", () => {
  const names = FIXTURE_TENANTS.map((t) => fixtures(t).tenant.name);
  const PAST = asked({ question: "past", as_of: JANUARY });

  it.each([
    [HALDEN, ["What are Brightwater Labs' incident severity levels?"]],
    [BRIGHTWATER, ["What is Halden Goods' return window?"]],
  ])("%s has one isolation check, and it hands off", async (tenant, expected) => {
    const { first, rest } = (await loadDemoQuestions(fixtureClient(tenant)))!;
    const all = [...first, ...rest];
    const others = names.filter((name) => name !== fixtures(tenant).tenant.name);
    const labelled = all.filter((q) => questionNotes(q, all, others).some((note) => note.startsWith("Isolation check")));
    expect(labelled.map((q) => q.question)).toEqual(expected);
    expect(labelled.every((q) => q.escalate)).toBe(true);
  });

  it("Halden's other notes are the dates of its three pairs, and Brightwater has none, so its policy and upgrade questions carry no label", async () => {
    const notes = async (tenant: string) => {
      const { first, rest } = (await loadDemoQuestions(fixtureClient(tenant)))!;
      const others = names.filter((name) => name !== fixtures(tenant).tenant.name);
      return [...first, ...rest].flatMap((q) => questionNotes(q, [...first, ...rest], others));
    };
    const isolation = "Isolation check: names another company";
    expect(await notes(HALDEN)).toEqual(["As of January 10, 2026", "As of December 23, 2026", "As of November 22, 2026", "As of December 23, 2026", isolation, "As of December 23, 2026", "As of November 22, 2026"]);
    expect(await notes(BRIGHTWATER)).toEqual([isolation]);
  });

  it("a date, for the past or for the same words on two dates", () => {
    const now = asked({ question: "same" });
    const later = asked({ question: "same", as_of: "2027-01-01" });
    expect(questionNotes(PAST, [PAST], [])).toEqual(["As of January 10, 2026"]);
    expect(questionNotes(now, [now, later], [])).toEqual(["As of November 22, 2026"]);
    expect(questionNotes(later, [now, later], [])).toEqual(["As of January 1, 2027"]);
    expect(questionNotes(now, [now, PAST], [])).toEqual([]);
  });

  it("both, when a question earns both", () => {
    const both = { ...PAST, question: "What did Acme do?" };
    expect(questionNotes(both, [both], ["Acme"])).toEqual(["As of January 10, 2026", "Isolation check: names another company"]);
  });

  it.each([
    ["What is ACME  labs' policy?", "Acme Labs", true],
    ["Is it Acme Labs?", "Acme Labs", true],
    ["Acme-Labs, what of it?", "Acme Labs", true],
    ["Is there a start date?", "Art", false],
    ["What about Acme?", "Acme Labs", false],
    ["What is the policy?", "", false],
  ])("%j names %j: %s", (question, name, named) => {
    expect(questionNotes(asked({ question }), [], [name])).toHaveLength(named ? 1 : 0);
  });

  it("the company's own name is no isolation check", () => {
    const question = asked({ question: "What is Halden Goods' return window?" });
    expect(questionNotes(question, [question], ["Brightwater Labs"])).toEqual([]);
  });
});

describe("demo mode", () => {
  it("with recorded answers only never asks anyone to sign in, and says nothing about questions being used", () => {
    const dir = path.join(ROOT, "components/ask");
    const files = readdirSync(dir).filter((f) => /^demo/i.test(f) && f !== "DemoLive.tsx");
    expect(files.length).toBeGreaterThan(0);
    const said = /sign(ed)?[ -](in|out)|\b(used|counted|limit)\b/i;
    for (const f of files) expect(readFileSync(path.join(dir, f), "utf8"), f).not.toMatch(said);
  });
});
