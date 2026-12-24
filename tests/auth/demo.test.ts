import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Auth.js only loads inside Next, so a stand-in shows whether it was set up at all.
const NextAuth = vi.hoisted(() => vi.fn(() => ({ handlers: {}, auth: vi.fn(), signIn: vi.fn(), signOut: vi.fn() })));
vi.mock("next-auth", () => ({ default: NextAuth }));
vi.mock("next-auth/providers/github", () => ({ default: {} }));

const STORE = path.resolve(import.meta.dirname, "../../.canon-cache/store");
const kept = () => (existsSync(STORE) ? readdirSync(STORE).length : 0);

describe("the real auth settings, by mode", () => {
  beforeEach(() => {
    vi.resetModules();
    NextAuth.mockClear();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("in the read-only demo counts in memory, writes nothing, and nobody is signed in or can sign in", async () => {
    vi.stubEnv("DEMO_MODE", "readonly");
    vi.stubEnv("AUTH_SECRET", undefined);
    const { auth, handlers, signIn, store } = await import("../../auth/config.ts");
    const before = kept();
    expect([await store.incr("ip:demo-test", 60_000), await store.incr("ip:demo-test", 60_000)]).toEqual([1, 2]);
    expect(kept()).toBe(before);
    expect(NextAuth).not.toHaveBeenCalled();
    expect(await auth()).toBeNull();
    expect(await signIn("github")).toBeUndefined();
    const asked = new Request("http://localhost/api/auth/session") as Parameters<typeof handlers.GET>[0];
    expect([(await handlers.GET(asked)).status, (await handlers.POST(asked)).status]).toEqual([404, 404]);
  });

  it("in the full app keeps files, and sets up Auth.js", async () => {
    vi.stubEnv("DEMO_MODE", "");
    const { store } = await import("../../auth/config.ts");
    expect(NextAuth).toHaveBeenCalledOnce();
    const before = kept();
    await store.incr("ip:full-app-test", 60_000);
    expect(kept()).toBe(before + 1);
    await store.del("ip:full-app-test");
    expect(kept()).toBe(before);
  });
});
