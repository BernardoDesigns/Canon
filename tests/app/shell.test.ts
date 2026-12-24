/**
 * The UI shell's rules (docs/plans/phase-2.md, section 4) that can be checked
 * without a browser. The rendered shell is checked by `npm run test:storybook`.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { tenantOptions, tenantOrNotFound } from "../../app/[tenant]/tenant.ts";
import { DEFAULT_SECTION, OWN_COMPANY, SECTIONS, sectionFromPath, sectionHref, sectionsOf, switchHref } from "../../components/shell/sections.ts";
import { OWN } from "../../engine/setup-state.ts";
import { loadTenants } from "../../engine/tenants.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");
const read = (p: string) => readFileSync(path.join(ROOT, p), "utf8");

describe("sections", () => {
  it("are Ask, Wiki, Documents, Review and Evals, each with a page", () => {
    expect(SECTIONS.map((s) => s.id)).toEqual(["ask", "wiki", "documents", "review", "evals"]);
    for (const s of SECTIONS) {
      const page = read(`app/[tenant]/${s.id}/page.tsx`);
      expect(page).toContain(`s.id === "${s.id}"`);
      expect(s.description.length).toBeGreaterThan(20);
    }
    expect(DEFAULT_SECTION).toBe("ask");
  });

  it("read the section from the URL only for the current tenant", () => {
    expect(sectionHref("halden-goods", "ask")).toBe("/halden-goods/ask");
    expect(sectionFromPath("/halden-goods/review", "halden-goods")).toBe("review");
    expect(sectionFromPath("/halden-goods/review/x", "halden-goods")).toBe("review");
    expect(sectionFromPath("/brightwater-labs/review", "halden-goods")).toBeNull();
    expect(sectionFromPath("/halden-goods/nope", "halden-goods")).toBeNull();
    expect(sectionFromPath(null, "halden-goods")).toBeNull();
  });
});

describe("a person's own company", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is the only one with Documents", () => {
    expect(OWN_COMPANY).toBe(OWN);
    expect(sectionsOf(OWN_COMPANY)).toEqual(SECTIONS);
    expect(sectionsOf("halden-goods").map((s) => s.id)).toEqual(["ask", "wiki", "review", "evals"]);
    expect(sectionFromPath("/mine/documents", OWN_COMPANY)).toBe("documents");
    expect(sectionFromPath("/halden-goods/documents", "halden-goods")).toBeNull();
  });

  it("switching away from Documents opens the other company's Ask page, and from any other section keeps it", () => {
    expect(switchHref("halden-goods", "documents")).toBe("/halden-goods/ask");
    expect(switchHref("halden-goods", "review")).toBe("/halden-goods/review");
    expect(switchHref(OWN_COMPANY, "wiki")).toBe("/mine/wiki");
    expect(switchHref(OWN_COMPANY, null)).toBe("/mine/ask");
  });

  it("is last in the menu, and isn't there in the read-only demo", () => {
    expect(tenantOptions().at(-1)).toEqual({ id: OWN_COMPANY, name: "Your company" });
    expect(tenantOrNotFound(OWN_COMPANY).name).toBe("Your company");
    vi.stubEnv("DEMO_MODE", "readonly");
    expect(tenantOptions()).toEqual(loadTenants().map(({ id, name }) => ({ id, name })));
    expect(() => tenantOrNotFound(OWN_COMPANY)).toThrow(/NEXT_HTTP_ERROR_FALLBACK;404/);
  });
});

describe("tenant from the URL", () => {
  it("a configured tenant resolves", () => {
    expect(tenantOrNotFound("halden-goods").name).toBe("Halden Goods");
  });

  it("an unknown or tampered tenant is a 404", () => {
    for (const bad of ["nobody", "../raw", "halden-goods/../brightwater-labs", "%2e%2e", ""]) {
      expect(() => tenantOrNotFound(bad), bad).toThrow(/NEXT_HTTP_ERROR_FALLBACK;404/);
    }
  });

  it("only ids and names reach the browser, in config order", () => {
    expect(tenantOptions().slice(0, -1)).toEqual(loadTenants().map(({ id, name }) => ({ id, name })));
    for (const t of tenantOptions()) expect(Object.keys(t).sort()).toEqual(["id", "name"]);
  });

  it("the root redirects to the first configured tenant's default section", () => {
    const home = read("app/page.tsx");
    expect(home).toMatch(/loadTenants\(\)\[0\]/);
    expect(home).toContain("redirect(sectionHref(first.id, DEFAULT_SECTION))");
  });
});

describe("shell boundaries", () => {
  const shell = readdirSync(path.join(ROOT, "components/shell")).filter((f) => /\.(ts|tsx)$/.test(f)).map((f) => `components/shell/${f}`);

  it("shell components never create a data client or reach server code", () => {
    const hits = shell.filter((f) => /\bkbClient\b|lib\/kb\/(client|server|demo)|engine\/|auth\/|\bfetch\s*\(/.test(read(f)));
    expect(hits).toEqual([]);
  });

  it("only the tenant layout provides the real client", () => {
    const users = ["app", "components"].flatMap(function walk(dir: string): string[] {
      return readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) =>
        d.isDirectory() ? walk(path.join(dir, d.name)) : /\.tsx?$/.test(d.name) && read(path.join(dir, d.name)).includes("AppKbProvider") ? [path.join(dir, d.name)] : [],
      );
    });
    expect(users.sort()).toEqual(["app/[tenant]/layout.tsx", "components/providers/AppKbProvider.tsx"]);
  });

  it("the tenant switcher changes tenant by navigating, keeping the section", () => {
    const src = read("components/shell/TenantSwitcher.tsx");
    expect(src).toContain("router.push(switchHref(selectedItem.id, sectionFromPath(pathname, current)))");
    expect(src).not.toMatch(/localStorage|sessionStorage|document\.cookie/);
  });

  it("next.config allows the cc tunnel for dev hydration (F19)", () => {
    expect(read("next.config.ts")).toContain('allowedDevOrigins: ["*.trycloudflare.com"]');
  });
});
