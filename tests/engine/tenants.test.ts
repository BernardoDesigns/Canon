import { describe, expect, it } from "vitest";
import { assertTenant } from "../../engine/tenants.ts";
import { sourceText } from "../../engine/raw.ts";
import { makeFixture } from "./fixture.ts";

describe("tenant boundary", () => {
  const root = makeFixture();

  it("accepts configured tenants only", () => {
    expect(assertTenant("acme", root).id).toBe("acme");
    for (const bad of ["../raw", "acme/../other", "", "ACME", null]) {
      expect(() => assertTenant(bad, root)).toThrow(/Unknown tenant/);
    }
  });

  it("refuses to read anything outside raw/", async () => {
    await expect(sourceText("config/tenants.yaml", root)).rejects.toThrow(/Not a raw source/);
    await expect(sourceText("raw/../config/tenants.yaml", root)).rejects.toThrow(/Not a raw source/);
  });
});
