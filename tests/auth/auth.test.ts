import { existsSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { storeAdapter } from "../../auth/adapter.ts";
import { allowSignIn, isAllowed, parseAllowlist } from "../../auth/allowlist.ts";
import { emailProvider } from "../../auth/email.ts";
import { fileStore, memoryStore, type Store } from "../../auth/store.ts";

describe("allowlist", () => {
  it("parses comma-separated emails, trims and lowercases them", () => {
    const list = parseAllowlist(" Ada@Example.com, bo@example.com ,,");
    expect([...list]).toEqual(["ada@example.com", "bo@example.com"]);
    expect(isAllowed("ADA@example.com", list)).toBe(true);
    expect(isAllowed("eve@example.com", list)).toBe(false);
    expect(isAllowed(null, list)).toBe(false);
    expect(parseAllowlist(undefined).size).toBe(0);
  });
  it("refuses sign-in for anyone off the list, with any provider", () => {
    const list = parseAllowlist("ada@example.com");
    expect(allowSignIn({ user: { email: "eve@example.com" } }, list)).toBe(false); // GitHub stranger
    expect(allowSignIn({ user: { email: null } }, list)).toBe(false); // GitHub account with no visible email
    expect(allowSignIn({ user: { email: "Ada@Example.com" } }, list)).toBe(true);
    expect(allowSignIn({ user: { email: "ada@example.com" } }, parseAllowlist(""))).toBe(false);
  });
});

for (const [name, make] of [
  ["memory store", (now: () => number) => memoryStore(now)],
  ["file store", (now: () => number) => fileStore(mkdtempSync(path.join(tmpdir(), "canon-store-")), now)],
] as const) {
  describe(name, () => {
    it("gets, sets, deletes and expires values", async () => {
      let t = 0;
      const s: Store = make(() => t);
      await s.set("a", { x: 1 });
      await s.set("b", 2, 1000);
      expect(await s.get("a")).toEqual({ x: 1 });
      t = 1001;
      expect(await s.get("b")).toBeNull();
      await s.del("a");
      expect(await s.get("a")).toBeNull();
    });
    it("counts, keeps the first TTL, and starts over once expired", async () => {
      let t = 0;
      const s: Store = make(() => t);
      expect(await s.incr("n", 1000)).toBe(1);
      t = 900;
      expect(await s.incr("n", 1000)).toBe(2);
      t = 1001;
      expect(await s.incr("n", 1000)).toBe(1);
    });
    it("gives one back, never below zero, and keeps the TTL", async () => {
      let t = 0;
      const s: Store = make(() => t);
      await s.decr("n");
      expect(await s.get("n")).toBeNull();
      await s.incr("n", 1000);
      await s.incr("n", 1000);
      t = 900;
      await s.decr("n");
      expect(await s.get("n")).toBe(1);
      await s.decr("n");
      await s.decr("n");
      expect(await s.get("n")).toBe(0);
      t = 1001;
      expect(await s.get("n")).toBeNull();
    });
  });
}

it("the file store never puts a key, such as an email, in a file name", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "canon-store-"));
  await fileStore(root).set("questions:ada@example.com:2026-11-22", 1);
  const names = readdirSync(path.join(root, ".canon-cache", "store"));
  expect(names).toHaveLength(1);
  expect(names[0]).toMatch(/^[0-9a-f]{64}\.json$/);
  expect(existsSync(path.join(root, ".canon-cache", "store", names[0]!))).toBe(true);
});

describe("Auth.js adapter on the store", () => {
  it("creates users and finds them by id, email and linked account", async () => {
    const a = storeAdapter(memoryStore());
    const u = await a.createUser!({ id: "", email: "ada@example.com", emailVerified: new Date("2026-11-22T00:00:00Z") });
    expect(await a.getUser!(u.id)).toMatchObject({ email: "ada@example.com" });
    expect((await a.getUserByEmail!("ADA@example.com"))?.id).toBe(u.id);
    expect((await a.getUser!(u.id))?.emailVerified).toBeInstanceOf(Date);
    await a.linkAccount!({ userId: u.id, provider: "github", providerAccountId: "42", type: "oauth" });
    expect((await a.getUserByAccount!({ provider: "github", providerAccountId: "42" }))?.id).toBe(u.id);
    expect(await a.getUserByAccount!({ provider: "github", providerAccountId: "43" })).toBeNull();
  });
  it("a sign-in token works once", async () => {
    const a = storeAdapter(memoryStore());
    const expires = new Date(Date.now() + 60_000);
    await a.createVerificationToken!({ identifier: "ada@example.com", token: "hashed-token", expires });
    expect(await a.useVerificationToken!({ identifier: "ada@example.com", token: "hashed-token" })).toEqual({ identifier: "ada@example.com", token: "hashed-token", expires });
    expect(await a.useVerificationToken!({ identifier: "ada@example.com", token: "hashed-token" })).toBeNull();
  });
});

describe("email sign-in", () => {
  const params = (url: string) => ({ identifier: "ada@example.com", url, expires: new Date(), token: "t", theme: {}, request: new Request("http://localhost"), provider: {} as never });
  it("prints the link in the server log locally", async () => {
    const log = vi.fn();
    await emailProvider({ NODE_ENV: "development" } as unknown as NodeJS.ProcessEnv, log).sendVerificationRequest(params("http://localhost:3000/api/auth/callback/email?token=abc"));
    expect(log).toHaveBeenCalledWith(expect.stringContaining("http://localhost:3000/api/auth/callback/email?token=abc"));
  });
  it("fails loudly in production instead of pretending to send", async () => {
    const log = vi.fn();
    await expect(emailProvider({ NODE_ENV: "production" } as unknown as NodeJS.ProcessEnv, log).sendVerificationRequest(params("x"))).rejects.toThrow(/no email service/);
    expect(log).not.toHaveBeenCalled();
  });
});
