/**
 * The page's one question to Auth.js's own session, after the browser's Back: only a clear yes counts
 * (docs/specs/s4b-3-leaving.md).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { signedInNow } from "../../components/providers/sessionCheck.ts";

const replying = (reply: Partial<Response> | Error) => vi.stubGlobal("fetch", vi.fn(async () => (reply instanceof Error ? Promise.reject(reply) : reply)));
const json = (body: unknown, ok = true) => ({ ok, json: async () => body });

afterEach(() => vi.unstubAllGlobals());

describe("is someone signed in now", () => {
  it("is a yes for a session with a user who has an email", async () => {
    replying(json({ user: { email: "a@halden.example" }, expires: "2027-01-01" }));
    expect(await signedInNow()).toBe(true);
  });

  it("asks Auth.js's own session on this origin, and never from a cache", async () => {
    replying(json({ user: { email: "a@halden.example" } }));
    await signedInNow();
    expect(fetch).toHaveBeenCalledWith("/api/auth/session", expect.objectContaining({ cache: "no-store", credentials: "same-origin" }));
  });

  it("is a no for no session, which Auth.js answers with null", async () => {
    replying(json(null));
    expect(await signedInNow()).toBe(false);
  });

  it("is a no for a user with no email, an empty one or one that isn't text", async () => {
    for (const user of [{}, { email: "" }, { email: 7 }, null]) {
      replying(json({ user }));
      expect(await signedInNow()).toBe(false);
    }
  });

  it("is a no for an error reply, a reply that isn't JSON, and no connection", async () => {
    replying(json({ user: { email: "a@halden.example" } }, false));
    expect(await signedInNow()).toBe(false);
    replying({ ok: true, json: async () => Promise.reject(new SyntaxError("not JSON")) });
    expect(await signedInNow()).toBe(false);
    replying(new TypeError("Failed to fetch"));
    expect(await signedInNow()).toBe(false);
  });
});
