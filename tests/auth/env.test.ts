import { describe, expect, it } from "vitest";
import { demoMode, isHosted } from "../../auth/env.ts";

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
});
