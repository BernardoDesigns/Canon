/**
 * The UI shell's rules (docs/plans/phase-2.md, section 4) that can be checked
 * without a browser. The rendered shell is checked by `npm run test:storybook`.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { tenantOptions, tenantOrNotFound } from "../../app/[tenant]/tenant.ts";
import { DEFAULT_SECTION, SECTIONS, sectionFromPath, sectionHref } from "../../components/shell/sections.ts";
import { loadTenants } from "../../engine/tenants.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");
const read = (p: string) => readFileSync(path.join(ROOT, p), "utf8");

describe("sections", () => {
  it("are Wiki, Ask, Review and Evals, each with a page, and an empty state unless the page has been built", () => {
    expect(SECTIONS.map((s) => s.id)).toEqual(["wiki", "ask", "review", "evals"]);
    for (const s of SECTIONS) {
      const page = read(`app/[tenant]/${s.id}/page.tsx`);
      expect(page).toContain(`s.id === "${s.id}"`);
      // Ask is built (S4b-2a): outside demo mode it is the question box.
      if (s.id !== "ask") expect(page).toContain("<EmptyState");
      expect(s.description.length).toBeGreaterThan(20);
    }
    expect(DEFAULT_SECTION).toBe("wiki");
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
    expect(tenantOptions()).toEqual(loadTenants().map(({ id, name }) => ({ id, name })));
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
    expect(src).toContain("router.push(sectionHref(selectedItem.id, sectionFromPath(pathname, current) ?? DEFAULT_SECTION))");
    expect(src).not.toMatch(/localStorage|sessionStorage|document\.cookie/);
  });

  it("next.config allows the cc tunnel for dev hydration (F19)", () => {
    expect(read("next.config.ts")).toContain('allowedDevOrigins: ["*.trycloudflare.com"]');
  });
});
