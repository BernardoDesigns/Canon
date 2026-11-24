/**
 * What comes back from asking, in words, and the import boundaries of
 * components/ask (docs/specs/s4b-1a-card-and-failures.md). What it looks like and
 * does in a browser is checked by tests/storybook/failed-request.spec.ts.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { failureHandoff, inSeconds, outcomeOf } from "../../components/ask/outcome.ts";
import type { Result } from "../../lib/kb/client.ts";
import { fixtures } from "../../lib/kb/fixtures/index.ts";
import type { Answer, ApiError } from "../../lib/kb/types.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");
const AT = 1_000;

const failed = (status: number, state: string, rest: Partial<ApiError> = {}): Result<Answer> => ({
  ok: false,
  status,
  state: state as ApiError["state"],
  error: "The API's own words.",
  ...rest,
});

describe("what came back", () => {
  it("an answer is an answer", () => {
    const { answer } = fixtures("halden-goods").answers[0]!;
    expect(outcomeOf({ ok: true, data: answer }, AT)).toEqual({ answer });
  });

  it("a lost connection can be asked again at once", () => {
    const failure = { why: "The connection to Canon was lost.", canAskAgain: true, at: AT, waitSeconds: 0 };
    expect(outcomeOf(null, AT)).toEqual({ failure });
  });

  it("a server error can be asked again at once, whatever state its reply carries", () => {
    const failure = { why: "Something went wrong on Canon's side.", canAskAgain: true, at: AT, waitSeconds: 0 };
    for (const reply of [failed(502, "server_error"), failed(500, "server_error"), failed(503, "something_new")])
      expect(outcomeOf(reply, AT)).toEqual({ failure });
  });

  it("too many requests waits as long as the server says", () => {
    const { failure } = outcomeOf(failed(429, "rate_limited", { retry_after_seconds: 42 }), AT);
    const why = "Too many requests came from this address in the last minute.";
    expect(failure).toEqual({ why, canAskAgain: true, at: AT, waitSeconds: 42 });
  });

  it("too many requests with no wait given waits 60 seconds", () => {
    expect(outcomeOf(failed(429, "rate_limited"), AT).failure).toMatchObject({ canAskAgain: true, waitSeconds: 60 });
  });

  it.each(["signed_out", "not_allowed", "unknown_tenant", "limit_reached", "bad_request", "not_found", "something_new"])(
    "%s isn't one it knows, so it gives the API's own words and can't be asked again",
    (state) => {
      const failure = { why: "The API's own words.", canAskAgain: false, at: AT, waitSeconds: 0 };
      expect(outcomeOf(failed(429, state), AT)).toEqual({ failure });
    },
  );

  it("an error with no words, or something else in their place, says no reason was given", () => {
    for (const error of ["", undefined, { message: "nested" }]) {
      const { failure } = outcomeOf(failed(400, "bad_request", { error } as Partial<ApiError>), AT);
      expect(failure).toMatchObject({ why: "Canon gave no reason.", canAskAgain: false });
    }
  });

  it("a reply that says OK and isn't an answer is an error, not an empty card", () => {
    for (const data of [null, {}, [], "<html>", { state: "bad_request", error: "Unexpected response (200)" }]) {
      const { failure } = outcomeOf({ ok: true, data: data as unknown as Answer }, AT);
      expect(failure).toMatchObject({ why: "What came back wasn't an answer from Canon.", canAskAgain: false });
    }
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

  it("says nothing about demo mode", () => {
    for (const { f, src } of files) expect(src, f).not.toMatch(/demo/i);
  });
});
