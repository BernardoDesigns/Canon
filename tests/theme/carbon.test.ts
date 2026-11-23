/**
 * Carbon wiring: one copy of each Carbon package, exact pins, IBM telemetry
 * denied, fonts served from the app, and the light/dark marks always agreeing.
 */
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as sass from "sass";
import { describe, expect, it } from "vitest";
import { applyTheme, resolveMode, THEME_ATTRIBUTE, THEME_STORAGE_KEY, themeInitScript } from "../../theme/apply-theme.ts";
import { themes } from "../../theme/canon-theme.ts";

const root = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const pkg = JSON.parse(readFileSync(root("package.json"), "utf8")) as {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  allowScripts?: Record<string, boolean>;
};
const lock = JSON.parse(readFileSync(root("package-lock.json"), "utf8")) as {
  packages: Record<string, { version?: string; hasInstallScript?: boolean }>;
};

describe("Carbon packages", () => {
  const direct = { ...pkg.dependencies, ...pkg.devDependencies };
  const ibm = Object.entries(direct).filter(([name]) => /^@(carbon|ibm)\//.test(name));

  it("are pinned to exact versions", () => {
    expect(ibm.length).toBeGreaterThan(0);
    for (const [name, range] of ibm) expect(range, name).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("are installed once each, at the pinned version", () => {
    const nested = Object.keys(lock.packages).filter((p) => /node_modules\/.+\/node_modules\/@(carbon|ibm)\//.test(p));
    expect(nested, "a second copy of a Carbon or IBM package is installed").toEqual([]);
    for (const [name, version] of ibm) expect(lock.packages[`node_modules/${name}`]?.version, name).toBe(version);
  });

  it("never run IBM's install-time telemetry scripts", () => {
    const withScripts = Object.entries(lock.packages)
      .filter(([p, info]) => /node_modules\/@(carbon|ibm)\//.test(p) && info.hasInstallScript)
      .map(([p]) => p.replace(/^.*node_modules\//, ""));
    const notDenied = withScripts.filter((name) => pkg.allowScripts?.[name] !== false);
    expect(notDenied, "add these to allowScripts as false (npm deny-scripts)").toEqual([]);
  });
});

describe("install scripts (config/install-scripts.json)", () => {
  const decisions = (JSON.parse(readFileSync(root("config/install-scripts.json"), "utf8")) as {
    decisions: Record<string, { allow: boolean; reason: string }>;
  }).decisions;
  const allow = (pkg.allowScripts ?? {}) as Record<string, boolean>;

  it("every installed package with an install script has an explicit decision, so npm install doesn't warn", () => {
    const withScripts = [...new Set(Object.entries(lock.packages).filter(([, i]) => i.hasInstallScript).map(([p]) => p.replace(/^.*node_modules\//, "")))];
    expect(withScripts.length).toBeGreaterThan(0);
    expect(withScripts.filter((n) => typeof allow[n] !== "boolean")).toEqual([]);
  });

  it("allowScripts and the reasons file list the same packages with the same decision, each with a one-line reason", () => {
    expect(Object.keys(decisions).sort()).toEqual(Object.keys(allow).sort());
    for (const [name, d] of Object.entries(decisions)) {
      expect(d.allow, name).toBe(allow[name]);
      expect(d.reason.trim().length, `${name}: reason`).toBeGreaterThan(20);
      expect(d.reason, `${name}: one line`).not.toContain("\n");
    }
  });

  it("nothing that phones home is allowed", () => {
    const allowed = Object.entries(decisions).filter(([, d]) => d.allow);
    expect(allowed.filter(([n, d]) => /^@(carbon|ibm)\//.test(n) || /telemetry|phones? home|analytics/i.test(d.reason))).toEqual([]);
  });
});

describe("Carbon styles", () => {
  const css = sass.compile(root("app/globals.scss"), { loadPaths: [root("node_modules")], quietDeps: true, silenceDeprecations: ["import", "global-builtin"] }).css;

  it("declare no fonts and load nothing from another host (fonts live in app/fonts.css)", () => {
    expect(css).not.toContain("@font-face");
    const urls = [...css.matchAll(/url\(\s*["']?([^"')]+)/g)].map((m) => m[1]!);
    expect(urls.filter((u) => /^(https?:)?\/\//.test(u))).toEqual([]);
  });

  it("app/fonts.css serves Plex Sans and Mono from the installed packages, and every file exists", () => {
    const fonts = readFileSync(root("app/fonts.css"), "utf8");
    const urls = [...fonts.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]!);
    expect(urls).toHaveLength(12);
    for (const u of urls) {
      expect(u).toMatch(/^\.\.\/node_modules\/@ibm\/plex-(sans|mono)\/fonts\/complete\/woff2\/[A-Za-z-]+\.woff2$/);
      expect(existsSync(root(u.slice(3))), u).toBe(true);
    }
  });

  it("emit both theme zones and the type variables the theme file uses", () => {
    for (const name of Object.values(themes)) expect(css).toContain(`.cds--${name} {`);
    expect(css).toContain("--cds-body-02-font-size");
  });

  it("define every --cds-* variable theme/canon-tokens.css points at, on :root or in both theme zones", () => {
    // Collect custom properties declared directly in rules whose selector is
    // :root (type, spacing) or a theme zone (color). Component-scoped ones
    // don't count: they are invisible to the page.
    const declared = (selector: RegExp) => {
      const names = new Set<string>();
      for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        if (!m[1]!.split(";").pop()!.split(",").some((sel) => selector.test(sel.trim()))) continue;
        for (const d of m[2]!.matchAll(/(--cds-[a-z0-9-]+)\s*:/g)) names.add(d[1]!);
      }
      return names;
    };
    const atRoot = declared(/^(:root|html)$/);
    const zones = Object.values(themes).map((t) => declared(new RegExp(`^\\.cds--${t}$`)));
    const used = [...readFileSync(root("theme/canon-tokens.css"), "utf8").matchAll(/var\((--cds-[a-z0-9-]+)\)/g)].map((m) => m[1]!);
    expect(used.length).toBeGreaterThan(50);
    const missing = [...new Set(used)].filter((v) => !atRoot.has(v) && !zones.every((z) => z.has(v)));
    expect(missing, "variables the page can't see").toEqual([]);
  });
});

/** A tiny stand-in for <html>, enough for the theme code. */
function fakeRoot() {
  const classes = new Set<string>(["cds--white", "keep-me"]);
  const attrs = new Map<string, string>();
  return {
    classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) },
    setAttribute: (k: string, v: string) => attrs.set(k, v),
    classes,
    attrs,
  };
}

describe("light and dark", () => {
  it("applyTheme sets the attribute and the matching Carbon class together", () => {
    const el = fakeRoot();
    applyTheme(el as unknown as HTMLElement, "dark");
    expect(el.attrs.get(THEME_ATTRIBUTE)).toBe("g100");
    expect([...el.classes].sort()).toEqual(["cds--g100", "keep-me"]);
    applyTheme(el as unknown as HTMLElement, "light");
    expect(el.attrs.get(THEME_ATTRIBUTE)).toBe("white");
    expect([...el.classes].sort()).toEqual(["cds--white", "keep-me"]);
  });

  it("resolves the stored choice, then the system setting", () => {
    expect(resolveMode("light", true)).toBe("light");
    expect(resolveMode("dark", false)).toBe("dark");
    expect(resolveMode("system", true)).toBe("dark");
    expect(resolveMode("system", false)).toBe("light");
  });

  const cases: Array<[string | null, boolean, string]> = [
    [null, false, themes.light],
    [null, true, themes.dark],
    ["system", true, themes.dark],
    ["light", true, themes.light],
    ["dark", false, themes.dark],
  ];
  for (const [stored, systemDark, expected] of cases) {
    it(`head script: stored ${stored ?? "nothing"}, system ${systemDark ? "dark" : "light"} gives ${expected}`, () => {
      const el = fakeRoot();
      const document = { documentElement: el };
      const localStorage = { getItem: (k: string) => (k === THEME_STORAGE_KEY ? stored : null) };
      const window = { matchMedia: (q: string) => ({ matches: q === "(prefers-color-scheme: dark)" && systemDark }) };
      new Function("document", "localStorage", "window", themeInitScript)(document, localStorage, window);
      expect(el.attrs.get(THEME_ATTRIBUTE)).toBe(expected);
      expect(el.classes.has(`cds--${expected}`)).toBe(true);
      expect([...el.classes].filter((c) => c.startsWith("cds--"))).toHaveLength(1);
    });
  }

  it("head script still applies the system setting when storage is blocked", () => {
    const el = fakeRoot();
    const localStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
    };
    const window = { matchMedia: () => ({ matches: true }) };
    new Function("document", "localStorage", "window", themeInitScript)({ documentElement: el }, localStorage, window);
    expect(el.attrs.get(THEME_ATTRIBUTE)).toBe(themes.dark);
  });
});
