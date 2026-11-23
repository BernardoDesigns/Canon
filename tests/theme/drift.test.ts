/**
 * The theme drift test (docs/plans/phase-2.md, section 1). Offline: it compares
 * the committed Figma snapshot, the installed Carbon packages and Canon's theme
 * file, and names the token whenever they disagree.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as carbonColors from "@carbon/colors";
import * as carbonLayout from "@carbon/layout";
import * as carbonThemes from "@carbon/themes";
import * as carbonType from "@carbon/type";
import { describe, expect, it } from "vitest";
import { color, spacing, themes, type } from "../../theme/canon-theme.ts";
import { renderTokensCss, TOKENS_CSS_PATH } from "../../tools/theme/build-css.ts";

const root = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const snapshot = JSON.parse(readFileSync(root("theme/figma-snapshot.json"), "utf8")) as {
  themes: Record<string, Record<string, string>>;
  spacingPx: Record<string, number>;
  colors: Record<string, string>;
};

type Decision = { decision: "code wins" | "pending"; reason: string };
const known = JSON.parse(readFileSync(root("theme/known-differences.json"), "utf8")) as {
  theme: Array<{ theme: string; token: string; figma: string; carbon: string | null } & Decision>;
  colors: Array<{ name: string; figma: string; carbon: string | null } & Decision>;
};

const camel = (s: string) => s.replace(/[- ]([a-zA-Z0-9])/g, (_, c: string) => c.toUpperCase());
type Rgba = [number, number, number, number];

/** Parses #rgb, #rrggbb and rgb()/rgba() into numbers, so formatting differences don't count. */
function parseColor(value: string): Rgba {
  const v = value.trim().toLowerCase();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(v);
  if (hex) {
    const h = hex[1]!.length === 3 ? [...hex[1]!].map((c) => c + c).join("") : hex[1]!;
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(1) as Rgba;
  }
  const fn = /^rgba?\(([^)]+)\)$/.exec(v);
  if (fn) {
    const parts = fn[1]!.split(",").map((p) => Number(p.trim()));
    return [parts[0]!, parts[1]!, parts[2]!, parts[3] ?? 1];
  }
  throw new Error(`Can't read color value: ${value}`);
}

function sameColor(a: string, b: string): boolean {
  const x = parseColor(a);
  const y = parseColor(b);
  return x[0] === y[0] && x[1] === y[1] && x[2] === y[2] && Math.abs(x[3] - y[3]) < 0.011;
}

const carbonTheme = (name: string) =>
  (carbonThemes as unknown as Record<string, Record<string, unknown> | undefined>)[name];

describe("theme file", () => {
  it("names two Carbon themes that exist in Figma and in @carbon/themes", () => {
    for (const name of Object.values(themes)) {
      expect(snapshot.themes[name], `Figma snapshot has no ${name} mode`).toBeDefined();
      expect(carbonTheme(name), `@carbon/themes has no ${name} theme`).toBeDefined();
    }
  });

  it("holds token names only: no colors, sizes or other raw values", () => {
    const source = readFileSync(root("theme/canon-theme.ts"), "utf8");
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    const raw = code.match(/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(|\b\d+(?:\.\d+)?(?:px|rem|em|pt|%)\b/gi);
    expect(raw, `raw values in theme/canon-theme.ts: ${raw?.join(", ")}`).toBeNull();
  });
});

describe("color tokens the theme uses", () => {
  const used = [...new Set(Object.values(color))];

  for (const [mode, name] of Object.entries(themes)) {
    it(`exist in Figma and in Carbon, with the same value (${mode}: ${name})`, () => {
      const figma = snapshot.themes[name]!;
      const carbon = carbonTheme(name)!;
      const problems: string[] = [];
      for (const token of used) {
        const f = figma[token];
        const c = carbon[camel(token)];
        if (f === undefined) problems.push(`${token}: not in the Figma snapshot`);
        if (typeof c !== "string") problems.push(`${token}: not in @carbon/themes ${name}`);
        const listed = known.theme.some((k) => k.theme === name && k.token === token);
        if (f !== undefined && typeof c === "string" && !sameColor(f, c) && !listed) {
          problems.push(`${token}: Figma ${f}, Carbon ${c} (not in theme/known-differences.json)`);
        }
      }
      expect(problems).toEqual([]);
    });
  }
});

describe("Figma snapshot against the Carbon packages", () => {
  /** Every theme token in the snapshot, compared with @carbon/themes. */
  function themeDifferences() {
    const found: Array<{ theme: string; token: string; figma: string; carbon: string | null }> = [];
    for (const name of Object.values(themes)) {
      const carbon = carbonTheme(name)!;
      for (const [token, value] of Object.entries(snapshot.themes[name]!)) {
        const c = carbon[camel(token)];
        if (typeof c !== "string") found.push({ theme: name, token, figma: value, carbon: null });
        else if (!sameColor(value, c)) found.push({ theme: name, token, figma: value, carbon: c });
      }
    }
    return found;
  }

  it("every theme difference is listed in theme/known-differences.json, and every listed one is still real", () => {
    const key = (d: { theme: string; token: string; figma: string; carbon: string | null }) =>
      `${d.theme} ${d.token}: Figma ${d.figma}, Carbon ${d.carbon ?? "missing"}`;
    expect(themeDifferences().map(key).sort()).toEqual(known.theme.map(key).sort());
  });

  it("every listed difference has an owner decision and a one-line reason", () => {
    for (const e of [...known.theme, ...known.colors]) {
      const label = "token" in e ? `${e.theme} ${e.token}` : e.name;
      expect(["code wins", "pending"], `${label}: decision`).toContain(e.decision);
      expect(e.reason?.trim().length, `${label}: reason`).toBeGreaterThan(10);
      expect(e.reason, `${label}: one line`).not.toContain("\n");
    }
  });

  it("every library color matches @carbon/colors, apart from the listed differences", () => {
    const colors = carbonColors as unknown as Record<string, unknown>;
    const problems: string[] = [];
    for (const [figmaName, value] of Object.entries(snapshot.colors)) {
      if (figmaName === "Transparent") continue; // Figma convenience swatch, not a Carbon color
      const m = /^(Default|Hover)\/([^/]+)\/(.+)$/.exec(figmaName);
      if (!m) {
        problems.push(`${figmaName}: unexpected name`);
        continue;
      }
      const [, kind, family, step] = m;
      const base = family === "Neutral" ? step!.toLowerCase() : camel(family!.toLowerCase()) + step;
      const key = kind === "Hover" ? `${base}Hover` : base;
      const c = colors[key];
      if (typeof c !== "string") problems.push(`${figmaName}: no ${key} in @carbon/colors`);
      else if (!sameColor(value, c)) problems.push(`${figmaName}: Figma ${value}, Carbon ${c}`);
    }
    expect(problems.sort()).toEqual(known.colors.map((k) => `${k.name}: Figma ${k.figma}, Carbon ${k.carbon}`).sort());
  });

  it("every spacing step matches @carbon/layout", () => {
    const layout = carbonLayout as unknown as Record<string, unknown>;
    const problems: string[] = [];
    for (const [token, px] of Object.entries(snapshot.spacingPx)) {
      if (token === "spacing-00") continue; // Figma only; Carbon starts at spacing-01
      const rem = layout[camel(token)];
      if (typeof rem !== "string") problems.push(`${token}: not in @carbon/layout`);
      else if (parseFloat(rem) * 16 !== px) problems.push(`${token}: Figma ${px}px, Carbon ${rem}`);
    }
    expect(problems).toEqual([]);
  });
});

describe("spacing and type tokens the theme uses", () => {
  it("spacing tokens exist in Figma and Carbon", () => {
    for (const token of Object.values(spacing)) {
      expect(snapshot.spacingPx[token], `${token} not in the Figma snapshot`).toBeDefined();
      expect((carbonLayout as unknown as Record<string, unknown>)[camel(token)], `${token} not in @carbon/layout`).toBeDefined();
    }
  });

  it("type tokens exist in @carbon/type", () => {
    for (const token of Object.values(type)) {
      expect((carbonType as unknown as Record<string, unknown>)[camel(token)], `${token} not in @carbon/type`).toBeDefined();
    }
  });
});

describe("generated CSS", () => {
  it("theme/canon-tokens.css is up to date (run npm run theme:css)", () => {
    expect(readFileSync(TOKENS_CSS_PATH, "utf8")).toBe(renderTokensCss());
  });

  it("only points at Carbon variables", () => {
    const values = [...renderTokensCss().matchAll(/^\s*--canon-[a-z0-9-]+:\s*([^;]+);$/gm)].map((m) => m[1]);
    expect(values.length).toBeGreaterThan(0);
    expect(values.every((v) => /^var\(--cds-[a-z0-9-]+\)$/.test(v!))).toBe(true);
  });
});
