import { describe, expect, it } from "vitest";
import { assertHostable, demoLive, demoMode, isHosted } from "../../auth/env.ts";

const env = (e: Record<string, string>) => e as unknown as NodeJS.ProcessEnv;

describe("deployment settings", () => {
  it("counts Vercel and any production server as hosted, local dev and tests as not", () => {
    expect(isHosted(env({ VERCEL: "1", NODE_ENV: "development" }))).toBe(true);
    expect(isHosted(env({ NODE_ENV: "production" }))).toBe(true);
    expect(isHosted(env({ NODE_ENV: "development" }))).toBe(false);
    expect(isHosted(env({ NODE_ENV: "test" }))).toBe(false);
  });
  it("reads DEMO_MODE and refuses anything unclear", () => {
    expect(demoMode(env({}))).toBeNull();
    expect(demoMode(env({ DEMO_MODE: "" }))).toBeNull();
    expect(demoMode(env({ DEMO_MODE: " readonly " }))).toBe("readonly");
    expect(() => demoMode(env({ DEMO_MODE: "read-only" }))).toThrow(/must be empty or "readonly"/);
    expect(() => demoMode(env({ DEMO_MODE: "true" }))).toThrow();
  });

  it("lets Vercel build the read-only demo and nothing else", () => {
    expect(() => assertHostable(env({ VERCEL: "1", DEMO_MODE: "readonly" }))).not.toThrow();
    expect(() => assertHostable(env({ VERCEL: "1" }))).toThrow("Only the read-only demo can be hosted for now. Set DEMO_MODE=readonly.");
    expect(() => assertHostable(env({ NODE_ENV: "production" }))).not.toThrow();
  });

  it("reads DEMO_LIVE, only in the read-only demo, and refuses anything unclear", () => {
    expect(demoLive(env({}))).toBe(false);
    expect(demoLive(env({ DEMO_LIVE: "", DEMO_MODE: "readonly" }))).toBe(false);
    expect(demoLive(env({ DEMO_LIVE: "on", DEMO_MODE: "readonly" }))).toBe(true);
    expect(() => demoLive(env({ DEMO_LIVE: "true", DEMO_MODE: "readonly" }))).toThrow(/must be empty or "on"/);
    expect(() => demoLive(env({ DEMO_LIVE: "on" }))).toThrow(/only works in the read-only demo/);
  });

  it("with live questions on, stops a build that lacks a setting, naming it and never showing a value", () => {
    const all = { VERCEL: "1", DEMO_MODE: "readonly", DEMO_LIVE: "on", ANTHROPIC_API_KEY: "key-value", KV_REST_API_URL: "https://url-value", KV_REST_API_TOKEN: "token-value" };
    expect(() => assertHostable(env(all))).not.toThrow();
    for (const name of ["ANTHROPIC_API_KEY", "KV_REST_API_URL", "KV_REST_API_TOKEN"]) {
      expect(() => assertHostable(env({ ...all, [name]: " " }))).toThrow(`Live questions in the demo need ${name}. Add what is missing, or remove DEMO_LIVE.`);
    }
    expect(() => assertHostable(env({ VERCEL: "1", DEMO_MODE: "readonly", DEMO_LIVE: "on" }))).toThrow("ANTHROPIC_API_KEY, KV_REST_API_URL, KV_REST_API_TOKEN");
  });
});
