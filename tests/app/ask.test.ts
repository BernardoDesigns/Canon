/**
 * What comes back from asking, in words, and the import boundaries of
 * components/ask (docs/specs/s4b-1a-card-and-failures.md). What it looks like and
 * does in a browser is checked by tests/storybook/failed-request.spec.ts.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { demoFailureOf } from "../../components/ask/demo.ts";
import { failureHandoff, inSeconds, limitLifted, limitMessage, liveFailureOf, outcomeOf, serverNow } from "../../components/ask/outcome.ts";
import { kbClient, type Result } from "../../lib/kb/client.ts";
import { FIXTURE_TENANTS, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { Answer, ApiError } from "../../lib/kb/types.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");
const AT = 1_000;
const LIMIT = "You've asked today's 25 questions.";
const TOO_MANY = "Too many requests came from your network in the last minute. Other people on it count too.";
const SERVER_ERROR = "Something went wrong on Canon's side.";
const NOT_UNDERSTOOD = "Canon got a reply it didn't understand.";
const OWN_WORDS = ["signed_out", "not_allowed", "unknown_tenant", "limit_reached", "bad_request", "not_found", "demo_readonly"];

const failed = (status: number, state: string, rest: Partial<ApiError> = {}): Result<Answer> => ({
  ok: false,
  status,
  state: state as ApiError["state"],
  error: "The API's own words.",
  ...rest,
});

describe("what came back", () => {
  it("every recorded answer is an answer", () => {
    for (const { answer } of FIXTURE_TENANTS.flatMap((t) => fixtures(t).answers))
      expect(outcomeOf({ ok: true, data: answer }, AT)).toEqual({ answer });
  });

  it("a lost connection can be asked again at once", () => {
    const failure = { why: "The connection to Canon was lost.", canAskAgain: true, at: AT, waitSeconds: 0 };
    expect(outcomeOf(null, AT)).toEqual({ failure });
  });

  it("a server error can be asked again at once, whatever state its reply carries", () => {
    const failure = { why: SERVER_ERROR, canAskAgain: true, at: AT, waitSeconds: 0 };
    for (const reply of [failed(502, "server_error"), failed(500, "server_error"), failed(503, "something_new")])
      expect(outcomeOf(reply, AT)).toEqual({ failure });
  });

  it("too many requests waits as long as the server says", () => {
    const { failure } = outcomeOf(failed(429, "rate_limited", { retry_after_seconds: 42 }), AT);
    expect(failure).toEqual({ why: TOO_MANY, canAskAgain: true, at: AT, waitSeconds: 42 });
  });

  it("too many requests with no wait given, or not a usable one, waits 60 seconds", () => {
    for (const retry_after_seconds of [undefined, 0, -5, Number.NaN, "soon", null] as (number | undefined)[]) {
      const { failure } = outcomeOf(failed(429, "rate_limited", { retry_after_seconds }), AT);
      expect(failure, String(retry_after_seconds)).toMatchObject({ canAskAgain: true, waitSeconds: 60 });
    }
  });

  it("a wait is whole seconds, never less than was asked for", () => {
    expect(outcomeOf(failed(429, "rate_limited", { retry_after_seconds: 1.2 }), AT).failure?.waitSeconds).toBe(2);
  });

  it("a 429 in Canon's own format is too many requests only when it says so", () => {
    expect(outcomeOf(failed(429, "limit_reached"), AT).failure).toMatchObject({ why: "The API's own words.", canAskAgain: false });
    expect(outcomeOf(failed(429, "something_new"), AT).failure).toMatchObject({ why: TOO_MANY, waitSeconds: 60 });
  });

  it.each(OWN_WORDS)("%s isn't one it has words for, so it gives the API's own and can't be asked again", (state) => {
    // Canon's own signed out and not allowed also ask for a sign-in: the page shows a panel and not this failure.
    const signIn = state === "signed_out" || state === "not_allowed" ? { signIn: state } : {};
    const failure = { why: "The API's own words.", canAskAgain: false, at: AT, waitSeconds: 0, ...signIn };
    expect(outcomeOf(failed(400, state), AT)).toEqual({ failure });
  });

  it("an error that isn't in Canon's format shows none of its words", () => {
    const foreign = [
      failed(400, "something_new"),
      failed(400, "toString"),
      failed(400, ["bad_request"] as unknown as string),
      ...["", "  ", undefined, null, { message: "nested" }].map((error) => failed(400, "bad_request", { error } as Partial<ApiError>)),
      failed(404, "bad_request", { error: "Unexpected response (404)" }),
    ];
    for (const reply of foreign) expect(outcomeOf(reply, AT).failure).toMatchObject({ why: NOT_UNDERSTOOD, canAskAgain: false });
  });

  it.each(["citations", "conflicts", "grounding", "usage"] as const)("a 200 with no %s isn't an answer", (part) => {
    const { answer } = fixtures("halden-goods").answers[0]!;
    const { [part]: _, ...without } = answer;
    const wrong = part === "citations" || part === "conflicts" ? {} : [];
    for (const data of [without, { ...answer, [part]: null }, { ...answer, [part]: "text" }, { ...answer, [part]: wrong }]) {
      const { failure } = outcomeOf({ ok: true, data: data as Answer }, AT);
      expect(failure).toMatchObject({ why: NOT_UNDERSTOOD, canAskAgain: false });
    }
  });

  it("a 200 that is nothing like an answer isn't one", () => {
    for (const data of [null, undefined, {}, [], "<html>", 7]) {
      const { failure } = outcomeOf({ ok: true, data: data as unknown as Answer }, AT);
      expect(failure).toMatchObject({ why: NOT_UNDERSTOOD, canAskAgain: false });
    }
  });
});

describe("Canon's own words, cut to one sentence", () => {
  const shown = (error: string) => outcomeOf(failed(400, "bad_request", { error }), AT).failure?.why;

  it.each([
    ["You've asked 25 questions today, the daily limit. It resets at midnight UTC.", "You've asked 25 questions today, the daily limit."],
    ["One! Two.", "One!"],
    ["One? Two.", "One?"],
    ["One.\nTwo.", "One."],
    ["  One. Two.  ", "One."],
    ["Use v1.2 of it. Then go.", "Use v1.2 of it."],
    ["Write to a.b@example.com. Then wait.", "Write to a.b@example.com."],
    ["See https://example.com/a.b?c=d. Then wait.", "See https://example.com/a.b?c=d."],
    ["Pick a day, e.g. today. Then wait.", "Pick a day, e.g. today."],
    ["It's over by 3. Cut it.", "It's over by 3."],
    ["No such knowledge base.", "No such knowledge base."],
  ])("%j is %j", (error, sentence) => expect(shown(error)).toBe(sentence));

  it("shows text with no sentence end as it is, however long", () => {
    for (const error of ["question is over 1000 characters", `${"word ".repeat(80)}end`]) expect(shown(error)).toBe(error);
  });
});

describe("replies through the real API client", () => {
  /** What someone sees when the network gives this reply. */
  async function seen(status: number, body: string, headers: Record<string, string> = {}) {
    const network = (async () => new Response(body, { status, headers })) as unknown as typeof fetch;
    const reply = await kbClient("halden-goods", { fetch: network }).ask({ question: "Is shipping free?" });
    return outcomeOf(reply, AT).failure;
  }
  const json = (status: number, body: unknown, headers?: Record<string, string>) => seen(status, JSON.stringify(body), headers);
  const PAGE = "<html><body>Sign in to this network</body></html>";
  const notUnderstood = { why: NOT_UNDERSTOOD, canAskAgain: false, at: AT, waitSeconds: 0 };

  it("a page instead of a 404 isn't Canon's words", async () => {
    expect(await seen(404, PAGE)).toEqual(notUnderstood);
  });

  it("a page instead of a 429 is too many requests, with its wait or 60 seconds", async () => {
    expect(await seen(429, PAGE)).toEqual({ why: TOO_MANY, canAskAgain: true, at: AT, waitSeconds: 60 });
    expect(await seen(429, PAGE, { "retry-after": "30" })).toMatchObject({ why: TOO_MANY, waitSeconds: 30 });
  });

  it("a page instead of a 503 is a server error", async () => {
    expect(await seen(503, PAGE)).toEqual({ why: SERVER_ERROR, canAskAgain: true, at: AT, waitSeconds: 0 });
  });

  it("a Wi-Fi sign-in page that says OK isn't an answer", async () => {
    expect(await seen(200, PAGE)).toEqual(notUnderstood);
  });

  it("JSON that isn't Canon's shows none of its words, whatever it holds", async () => {
    const { answer } = fixtures("halden-goods").answers[0]!;
    const bodies = [{ message: "Not found" }, { error: { code: 1 } }, { error: "Nope", state: "nope" }, { ok: true }, ["a"], "text", null];
    for (const body of bodies) expect(await json(404, body), JSON.stringify(body)).toEqual(notUnderstood);
    for (const body of [{ message: "Slow down" }, ["a"], null]) expect(await json(429, body)).toMatchObject({ why: TOO_MANY });
    expect(await json(503, { message: "Down" })).toMatchObject({ why: SERVER_ERROR });
    expect(await json(200, { message: "Hello" })).toEqual(notUnderstood);
    expect(await json(200, answer)).toBeUndefined();
  });

  it("an error in Canon's format shows its first sentence", async () => {
    const demo = { state: "demo_readonly", error: "This demo is read-only. Review decisions can't be changed here." };
    expect(await json(403, demo)).toEqual({ ...notUnderstood, why: "This demo is read-only." });
  });

  it("Canon's daily question limit is a 429 and isn't too many requests", async () => {
    const limit = { state: "limit_reached", error: "You've asked 25 questions today, the daily limit. It resets at midnight UTC." };
    expect(await json(429, limit)).toEqual({ ...notUnderstood, why: "You've asked 25 questions today, the daily limit." });
  });

  it("Canon's rate limit is too many requests, with the wait in its header", async () => {
    const limit = { state: "rate_limited", error: "Too many requests from this address. Try again in a minute." };
    expect(await json(429, limit, { "retry-after": "42" })).toMatchObject({ why: TOO_MANY, waitSeconds: 42 });
  });
});

describe("the live page says whether a question was used (docs/specs/s4b-2b-limits-and-failures.md)", () => {
  const live = (reply: Result<Answer> | null, at = AT) => liveFailureOf(reply, at);
  const foreign = [failed(400, "something_new"), failed(404, "bad_request", { error: "Unexpected response (404)" }), failed(404, "bad_request", { state: undefined, error: undefined })];

  it("a server error in Canon's own words says the attempt didn't use up a question, and can be asked again", () => {
    for (const reply of [failed(502, "server_error"), failed(500, "server_error")])
      expect(live(reply)).toEqual({ why: `${SERVER_ERROR} This attempt didn't use up a question.`, canAskAgain: true, at: AT, waitSeconds: 0 });
  });

  it("a 5xx that isn't in Canon's own words says it may still count, and can be asked again", () => {
    const hostTimeout = failed(504, "server_error", { error: "Unexpected response (504)" });
    const notCanons = [failed(503, "something_new"), failed(500, "server_error", { error: undefined }), failed(502, "server_error", { error: "" }), hostTimeout];
    for (const reply of notCanons)
      expect(live(reply), JSON.stringify(reply)).toEqual({ why: `${SERVER_ERROR} This attempt may still count as a question.`, canAskAgain: true, at: AT, waitSeconds: 0 });
  });

  it("a lost connection says it may still count, and can be asked again", () => {
    expect(live(null)).toEqual({ why: "The connection to Canon was lost. If Canon had already answered, it may still count.", canAskAgain: true, at: AT, waitSeconds: 0 });
  });

  it("a reply that isn't Canon's says it may still count, and only reloading is left", () => {
    const why = `${NOT_UNDERSTOOD} This attempt may still count as a question.`;
    const nothingToAsk = { why, canAskAgain: false, at: AT, waitSeconds: 0, ended: true };
    for (const reply of [...foreign, { ok: true, data: null } as unknown as Result<Answer>]) expect(live(reply)).toEqual(nothingToAsk);
  });

  it("a reply with no state or no message is a reply that isn't Canon's", () => {
    for (const rest of [{ state: undefined }, { error: undefined }, { error: "" }]) expect(live(failed(404, "bad_request", rest)).why).toContain("may still count");
  });

  it("too many requests, and Canon's own words, say nothing about the count and keep their countdown", () => {
    expect(live(failed(429, "rate_limited", { retry_after_seconds: 42 }))).toEqual({ why: TOO_MANY, canAskAgain: true, at: AT, waitSeconds: 42 });
    expect(live(failed(400, "bad_request")).why).toBe("The API's own words.");
    expect(live(failed(404, "unknown_tenant")).why).toBe("The API's own words.");
  });

  it("never says an attempt was free unless Canon's own words say it was a server error", () => {
    const replies = [null, ...foreign, failed(502, "server_error"), failed(503, "x"), failed(500, "server_error", { error: undefined }), failed(504, "server_error", { error: "Unexpected response (504)" }), failed(429, "rate_limited"), failed(429, "limit_reached"), failed(429, "x"), failed(401, "signed_out"), failed(403, "not_allowed"), failed(400, "bad_request"), failed(404, "unknown_tenant")];
    for (const reply of replies) {
      const free = /didn't use up/.test(live(reply).why);
      expect(free, JSON.stringify(reply)).toBe(Boolean(reply && !reply.ok && reply.state === "server_error" && reply.error === "The API's own words."));
    }
  });

  it("the daily limit waits for the next UTC midnight and names the time in the reader's zone", () => {
    const at = Date.parse("2026-11-22T12:00:00Z");
    const { why, resetsAt, canAskAgain } = live(failed(429, "limit_reached"), at);
    expect(new Date(resetsAt!).toISOString()).toBe("2026-11-23T00:00:00.000Z");
    expect(canAskAgain).toBe(false);
    expect(why).toBe(limitMessage({ limit: LIMIT, resetsAt }, at).join(" "));
    expect(live(failed(429, "limit_reached"), Date.parse("2026-11-22T23:59:59.999Z")).resetsAt).toBe(resetsAt);
    expect(live(failed(429, "limit_reached"), Date.parse("2026-11-23T00:00:00Z")).resetsAt).toBe(Date.parse("2026-11-24T00:00:00Z"));
  });

  describe("the daily limit on a wrong clock", () => {
    const TRUE_RESET = Date.parse("2026-11-23T00:00:00Z");
    const MIN = 60_000;
    const limit = (at: number, wait: unknown) => live(failed(429, "limit_reached", { retry_after_seconds: wait as number }), at);
    it("a clock 5 minutes fast lifts 3 minutes later and names the true midnight", () => {
      const at = TRUE_RESET + 2 * MIN;
      expect(limit(at, 180)).toMatchObject({ resetsAt: TRUE_RESET, liftsAt: at + 3 * MIN });
    });
    it("a clock 5 minutes slow lifts at the server's midnight and names it", () => {
      const at = TRUE_RESET - 8 * MIN;
      expect(limit(at, 180)).toMatchObject({ resetsAt: TRUE_RESET, liftsAt: at + 3 * MIN });
      expect(limit(at, 180).liftsAt).toBeLessThan(TRUE_RESET);
    });
    it("a right clock names the midnight it has always named", () => {
      expect(limit(TRUE_RESET - 3 * MIN, 180)).toMatchObject({ resetsAt: TRUE_RESET, liftsAt: TRUE_RESET });
    });
    it("the message gives 7:00 PM in New York on both clocks", () => {
      for (const at of [TRUE_RESET + 2 * MIN, TRUE_RESET - 8 * MIN]) {
        const { resetsAt } = limit(at, 180);
        expect(limitMessage({ limit: LIMIT, resetsAt }, at, "America/New_York")[1]).toContain("at 7:00 PM your time");
      }
    });
    it.each([undefined, 0, -5, Number.NaN, "180", null, 86_401])("a wait of %s is no wait: the device's next midnight", (wait) => {
      const at = Date.parse("2026-11-22T12:00:00Z");
      expect(limit(at, wait)).toMatchObject({ resetsAt: TRUE_RESET, liftsAt: TRUE_RESET });
      expect(limit(TRUE_RESET + 2 * MIN, wait).resetsAt).toBe(TRUE_RESET + 86_400_000);
    });
    it("names the true midnight just inside 12 hours either way, and the time of day stays right beyond", () => {
      const HOUR = 60 * MIN;
      const reached = TRUE_RESET - 3 * MIN;
      for (const error of [11 * HOUR + 59 * MIN, -(11 * HOUR + 59 * MIN)]) expect(limit(reached + error, 180).resetsAt, String(error)).toBe(TRUE_RESET);
      // 12 hours out the day is wrong, and the time of day is not.
      expect((limit(reached + 12 * HOUR, 180).resetsAt! - TRUE_RESET) % 86_400_000).toBe(0);
    });
    it("counts the wait on the timer as well, which a clock set right can't hold back", () => {
      // 3 hours fast, the limit reached at 12:00 UTC (15:00 on the device), a 12 hour wait: 03:00 on that clock.
      const at = Date.parse("2026-11-22T15:00:00Z");
      const failure = limit(at, 43_200);
      expect(failure.liftsAt).toBe(Date.parse("2026-11-23T03:00:00Z"));
      const heard = failure.heardAt!;
      // The clock is set right, so at the server's midnight it reads 00:00: the timer says the wait has passed.
      expect(limitLifted(failure, TRUE_RESET, heard + 43_199_999)).toBe(false);
      expect(limitLifted(failure, TRUE_RESET, heard + 43_200_000)).toBe(true);
      // A slow clock moved forward lifts early by the clock alone, and a plain wait with no timer count is the clock's.
      expect(limitLifted(failure, failure.liftsAt!, heard)).toBe(true);
      expect(limitLifted({ ...failure, heardAt: undefined }, TRUE_RESET, heard + 43_200_000)).toBe(false);
      expect(limit(at, undefined).heardAt).toBeUndefined();
    });
    it("the server's time is the device's less the clock's error, which is 0 with no wait", () => {
      const fast = limit(Date.parse("2026-11-22T15:00:00Z"), 43_200);
      expect(new Date(serverNow(fast, Date.parse("2026-11-24T00:30:00Z"))).toISOString()).toBe("2026-11-23T21:30:00.000Z");
      const slow = limit(Date.parse("2026-11-22T10:00:00Z"), 43_200);
      expect(new Date(serverNow(slow, Date.parse("2026-11-23T22:05:00Z"))).toISOString()).toBe("2026-11-24T00:05:00.000Z");
      const right = limit(Date.parse("2026-11-22T12:00:00Z"), undefined);
      expect(serverNow(right, 5_000)).toBe(5_000);
    });
    it("the message judges \"tomorrow\" by the server's time, not the device's", () => {
      const HOUR = 60 * MIN;
      // 5 minutes fast at 23:57 UTC, 3 hours fast at 10:00 PM in New York, and 1 hour slow at 12:30 AM there.
      for (const [server, error] of [["2026-11-22T23:57:00Z", 5 * MIN], ["2026-11-22T03:00:00Z", 3 * HOUR], ["2026-11-22T05:30:00Z", -HOUR]] as const) {
        const now = Date.parse(server);
        const failure = limit(now + error, (TRUE_RESET - now) / 1000);
        expect(failure.resetsAt, server).toBe(TRUE_RESET);
        expect(failure.why, server).toBe(limitMessage({ limit: LIMIT, resetsAt: TRUE_RESET }, now).join(" "));
      }
    });
    it("a whole day's wait is accepted", () => {
      expect(limit(TRUE_RESET, 86_400)).toMatchObject({ resetsAt: TRUE_RESET + 86_400_000 });
    });
  });

  it("the daily limit only comes from Canon's own words", () => {
    expect(live(failed(429, "limit_reached", { error: "" })).resetsAt).toBeUndefined();
    expect(live(failed(429, "rate_limited")).resetsAt).toBeUndefined();
  });

  it.each([
    ["America/New_York", "7:00 PM"],
    ["Asia/Kolkata", "5:30 AM"],
    ["UTC", "12:00 AM"],
  ])("in %s the limit lifts at %s", (zone, time) => {
    const said = limitMessage({ limit: LIMIT, resetsAt: Date.parse("2026-11-23T00:00:00Z") }, Date.parse("2026-11-22T12:00:00Z"), zone);
    expect(said.join(" ")).toBe(
      `You've asked today's 25 questions. You can ask again ${zone === "America/New_York" ? "" : "tomorrow "}at ${time} your time (midnight UTC). Your question stays here until then.`,
    );
  });

  describe("'tomorrow' when the time falls on the reader's next day, judged against now", () => {
    const said = (resetsAt: string, now: string, zone: string) => limitMessage({ limit: LIMIT, resetsAt: Date.parse(resetsAt) }, Date.parse(now), zone)[1]!;
    const MIDNIGHT = "2026-11-23T00:00:00Z";
    it.each([
      // New York: 7:00 PM on the 22nd. Same day from 7 AM, the day before at 11 PM on the 21st.
      ["America/New_York", MIDNIGHT, "2026-11-22T12:00:00Z", "You can ask again at 7:00 PM"],
      ["America/New_York", MIDNIGHT, "2026-11-22T04:00:00Z", "You can ask again tomorrow at 7:00 PM"],
      // Kolkata: 5:30 AM on the 23rd. Same day from 1:30 AM, the day before at 5:30 PM on the 22nd.
      ["Asia/Kolkata", MIDNIGHT, "2026-11-22T20:00:00Z", "You can ask again at 5:30 AM"],
      ["Asia/Kolkata", MIDNIGHT, "2026-11-22T12:00:00Z", "You can ask again tomorrow at 5:30 AM"],
      // UTC: 12:00 AM on the 23rd is always the next day until it comes, and the day has begun at it.
      ["UTC", MIDNIGHT, "2026-11-22T12:00:00Z", "You can ask again tomorrow at 12:00 AM"],
      ["UTC", MIDNIGHT, "2026-11-22T23:59:59Z", "You can ask again tomorrow at 12:00 AM"],
      ["UTC", MIDNIGHT, MIDNIGHT, "You can ask again at 12:00 AM"],
      // Clock changes. New York fell back on Nov 1, 2026 (a 25 hour day) and springs forward on Mar 14, 2027.
      ["America/New_York", "2026-11-02T00:00:00Z", "2026-11-01T03:00:00Z", "You can ask again tomorrow at 7:00 PM"],
      ["America/New_York", "2026-11-02T00:00:00Z", "2026-11-01T05:30:00Z", "You can ask again at 7:00 PM"],
      ["America/New_York", "2026-11-02T00:00:00Z", "2026-11-01T06:30:00Z", "You can ask again at 7:00 PM"],
      ["America/New_York", "2027-03-15T00:00:00Z", "2027-03-14T03:00:00Z", "You can ask again tomorrow at 8:00 PM"],
      ["America/New_York", "2027-03-15T00:00:00Z", "2027-03-14T12:00:00Z", "You can ask again at 8:00 PM"],
    ])("in %s, reset %s, now %s: %s", (zone, resetsAt, now, start) => {
      expect(said(resetsAt, now, zone).startsWith(`${start} your time (midnight UTC).`)).toBe(true);
    });
  });

  it("the read-only demo says nothing about a question being used, and has no daily limit", () => {
    for (const reply of [null, failed(502, "server_error"), failed(504, "server_error", { error: "Unexpected response (504)" }), failed(404, "bad_request", { error: "Unexpected response (404)" }), failed(429, "limit_reached")]) {
      const failure = demoFailureOf(reply, AT);
      expect(failure.why, JSON.stringify(reply)).not.toMatch(/count|use up|used|25/);
      expect(failure.resetsAt).toBeUndefined();
    }
  });

  it("what is copied for a person names the same sentence the page shows", () => {
    const { why } = live(failed(502, "server_error"));
    expect(failureHandoff("Why?", "2026-01-10", why)).toContain(`What happened: ${SERVER_ERROR} This attempt didn't use up a question.`);
    const limit = live(failed(429, "limit_reached"), AT);
    expect(failureHandoff("Why?", "2026-01-10", limit.why)).toContain(`What happened: ${limitMessage(limit, AT).join(" ")}`);
  });
});

describe("the words", () => {
  it("count many seconds and one second differently", () => {
    expect(inSeconds(60)).toBe("in 60 seconds");
    expect(inSeconds(2)).toBe("in 2 seconds");
    expect(inSeconds(1)).toBe("in 1 second");
  });

  it("hand off the question, its date and what happened", () => {
    expect(failureHandoff("Why?", "2026-01-10", "The connection to Canon was lost.")).toBe(
      "Question: Why?\nAs of: January 10, 2026\nWhat happened: The connection to Canon was lost.",
    );
  });
});

describe("components/ask boundaries", () => {
  const dir = path.join(ROOT, "components/ask");
  const files = readdirSync(dir).map((f) => ({ f, src: readFileSync(path.join(dir, f), "utf8") }));

  it("runs nothing from the engine, auth or lib/kb, and gets data from the provider only", () => {
    const fetches = /\bfetch\s*\(|\bkbClient\b/;
    const runsServerCode = /import\s+(?!type\b)[^;]*from\s+"[^"]*(engine|auth|lib\/kb)\//;
    const hits = files.filter(({ src }) => fetches.test(src) || runsServerCode.test(src));
    expect(hits.map((h) => h.f)).toEqual([]);
  });

  it("styles nothing inline and holds no raw colors", () => {
    for (const { f, src } of files) expect(src, f).not.toMatch(/style=\{|#[0-9a-f]{6}\b|\brgba?\(/i);
  });

  it("says nothing about demo mode, apart from the demo's own files", () => {
    const shared = files.filter(({ f }) => !["demo.ts", "demo.module.scss", "DemoList.tsx", "DemoAsk.tsx", "DemoLive.tsx", "visitor.ts"].includes(f));
    expect(shared.length).toBeGreaterThan(0);
    // Apart from the name of one of the API's states, in the list of all of them.
    for (const { f, src } of shared) expect(src.replace("  demo_readonly: true,\n", ""), f).not.toMatch(/demo/i);
  });
});
