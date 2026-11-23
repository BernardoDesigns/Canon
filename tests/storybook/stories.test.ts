/**
 * Offline checks on the Storybook setup (plan sections 2, 3 and 5). The
 * browser-side checks live in network.spec.ts (`npm run test:storybook`).
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import pkg from "../../package.json" with { type: "json" };

const root = (p: string) => path.resolve(import.meta.dirname, "../..", p);
const read = (p: string) => readFileSync(root(p), "utf8");
const storyFiles = (dir = "stories"): string[] =>
  readdirSync(root(dir), { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? storyFiles(path.join(dir, d.name)) : d.name.endsWith(".stories.tsx") ? [path.join(dir, d.name)] : [],
  );

describe("Storybook setup", () => {
  it("pins Storybook, the themes addon and Playwright exactly, as dev dependencies only", () => {
    const dev = pkg.devDependencies as Record<string, string>;
    const deps = (pkg as { dependencies?: Record<string, string> }).dependencies ?? {};
    for (const name of ["storybook", "@storybook/nextjs-vite", "@storybook/addon-themes"]) expect(dev[name], name).toBe("10.6.8");
    expect(dev["@playwright/test"]).toBe("1.65.1");
    for (const name of Object.keys(deps)) expect(name, `${name} belongs in devDependencies`).not.toMatch(/storybook|playwright/);
  });

  it("main.ts turns off Storybook's telemetry and crash reports, and allows tunnel hosts", () => {
    const main = read(".storybook/main.ts");
    expect(main).toMatch(/disableTelemetry:\s*true/);
    expect(main).toMatch(/enableCrashReports:\s*false/);
    expect(main).toContain(`allowedHosts: [".trycloudflare.com"]`);
  });

  it("preview.tsx gives every story the harness theme setting and both decorators", () => {
    const preview = read(".storybook/preview.tsx");
    expect(preview).toMatch(/harness:\s*\{\s*theme:\s*\{\s*attribute:\s*"data-carbon-theme",\s*values:\s*\{\s*light:\s*themes\.light,\s*dark:\s*themes\.dark\s*\}/);
    expect(preview).toMatch(/decorators:\s*\[withCarbonTheme,\s*withFixtureClient\]/);
    expect(preview).toContain("applyTheme(document.documentElement");
  });

  it("there are stories, and none sets its own theme global or harness setting", () => {
    const files = storyFiles();
    expect(files.length).toBeGreaterThan(0);
    const offenders = files.filter((f) => /\bharness\b|\bglobals\s*:|initialGlobals/.test(read(f)));
    expect(offenders).toEqual([]);
  });

  it("nothing Storybook loads uses import attributes (its dev transform rewrites them to `assert`, which Chromium rejects)", () => {
    const loaded = (dir: string): string[] =>
      readdirSync(root(dir), { withFileTypes: true }).flatMap((d) =>
        d.isDirectory() ? loaded(path.join(dir, d.name)) : /\.(ts|tsx)$/.test(d.name) ? [path.join(dir, d.name)] : [],
      );
    const files = ["stories", ".storybook", "components", "theme", "lib/kb/fixtures"].flatMap(loaded).filter((f) => !f.endsWith("build.ts"));
    expect(files.filter((f) => /\bfrom\s+["'][^"']+["']\s+(with|assert)\s*\{/.test(read(f)))).toEqual([]);
  });

  it("stories never reach the real client, the API or server code", () => {
    const offenders = storyFiles().filter((f) => {
      const s = read(f);
      return /\bkbClient\s*\(|\bfetch\s*\(|from\s+"[^"]*(engine\/|lib\/kb\/server|lib\/kb\/demo|auth\/|app\/api\/)/.test(s);
    });
    expect(offenders).toEqual([]);
  });
});
