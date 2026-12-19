/**
 * A question kept through signing in (docs/specs/s4b-2b-signing-in.md): which company it is kept for,
 * what happens to storage that is blocked or unreadable, and where Auth.js's pages send people back to.
 * How the page uses it is checked by tests/storybook/signing-in.spec.ts.
 */
import { describe, expect, it } from "vitest";
import { clearKept, keep, takeKept } from "../../components/ask/kept.ts";
import { failureOf } from "../../components/ask/outcome.ts";
import { authHref } from "../../components/ask/signIn.ts";

/** The tab's storage, in memory. */
function tab(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    key: (i) => [...items.keys()][i] ?? null,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
    clear: () => items.clear(),
  };
}

const blocked = (): Storage =>
  new Proxy({} as Storage, {
    get() {
      throw new DOMException("The operation is insecure.", "SecurityError");
    },
  });

describe("a kept question", () => {
  it("comes back once, for the company it was kept for, and is gone after", () => {
    const storage = tab();
    keep("halden-goods", { question: "How many days?", date: "2026-01-10" }, storage);
    expect(takeKept("halden-goods", storage)).toEqual({ question: "How many days?", date: "2026-01-10" });
    expect(takeKept("halden-goods", storage)).toBeNull();
    expect(storage.length).toBe(0);
  });

  it("never shows under another company, and is left for its own", () => {
    const storage = tab();
    keep("halden-goods", { question: "Halden's", date: null }, storage);
    expect(takeKept("brightwater-labs", storage)).toBeNull();
    expect(takeKept("halden-goods", storage)?.question).toBe("Halden's");
  });

  it("keeps a question for each company apart", () => {
    const storage = tab();
    keep("halden-goods", { question: "One", date: null }, storage);
    keep("brightwater-labs", { question: "Two", date: "2026-02-01" }, storage);
    expect(takeKept("brightwater-labs", storage)).toEqual({ question: "Two", date: "2026-02-01" });
    expect(takeKept("halden-goods", storage)).toEqual({ question: "One", date: null });
  });

  it("is dropped when it can't be read, and the box stays empty", () => {
    const storage = tab();
    for (const bad of ["{not json", "null", "7", '{"question":5}', '{"question":""}']) {
      storage.setItem("canon:ask:kept:halden-goods", bad);
      expect(takeKept("halden-goods", storage), bad).toBeNull();
      expect(storage.length, bad).toBe(0);
    }
  });

  it("drops a date that isn't a day, and keeps the question", () => {
    const storage = tab();
    storage.setItem("canon:ask:kept:halden-goods", JSON.stringify({ question: "Q", date: "tomorrow" }));
    expect(takeKept("halden-goods", storage)).toEqual({ question: "Q", date: null });
  });

  it("is nothing, and breaks nothing, when storage is blocked", () => {
    expect(() => keep("halden-goods", { question: "Q", date: null }, blocked())).not.toThrow();
    expect(takeKept("halden-goods", blocked())).toBeNull();
    expect(() => clearKept(blocked())).not.toThrow();
    expect(takeKept("halden-goods", null)).toBeNull();
  });

  it("is cleared for every company at once, and nothing else is", () => {
    const storage = tab();
    keep("halden-goods", { question: "One", date: null }, storage);
    keep("brightwater-labs", { question: "Two", date: null }, storage);
    storage.setItem("theme", "g100");
    clearKept(storage);
    expect(storage.length).toBe(1);
    expect(storage.getItem("theme")).toBe("g100");
  });
});

describe("where Auth.js's pages send people back to", () => {
  it("is the same company's Ask page, whether signing in or signing out", () => {
    expect(authHref("start", "halden-goods")).toBe("/api/auth/signin?callbackUrl=%2Fhalden-goods%2Fask");
    expect(authHref("signed_out", "brightwater-labs")).toBe("/api/auth/signin?callbackUrl=%2Fbrightwater-labs%2Fask");
    expect(authHref("not_allowed", "halden-goods")).toBe("/api/auth/signout?callbackUrl=%2Fhalden-goods%2Fask");
  });
});

describe("which failures ask for a sign-in", () => {
  const reply = (status: number, state: string, error: string) => ({ ok: false as const, status, state, error }) as never;

  it("are Canon's own signed out and not allowed, and no others", () => {
    expect(failureOf(reply(401, "signed_out", "Sign in to use live answers."), 0).signIn).toBe("signed_out");
    expect(failureOf(reply(403, "not_allowed", "This account isn't on the list."), 0).signIn).toBe("not_allowed");
    expect(failureOf(reply(403, "not_reviewer", "Reviewers only."), 0).signIn).toBeUndefined();
    expect(failureOf(reply(502, "server_error", "Canon couldn't answer."), 0).signIn).toBeUndefined();
  });

  it("is not asked for by a reply that only looks like one, such as a network's own 401", () => {
    expect(failureOf(reply(401, "signed_out", "Unexpected response (401)"), 0).signIn).toBeUndefined();
    expect(failureOf(reply(401, "other", "Sign in"), 0).signIn).toBeUndefined();
  });
});
