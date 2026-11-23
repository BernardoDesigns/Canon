/**
 * The protected-path locks (docs/plans/phase-2.md, section 6). Checks the two
 * lock files say what CLAUDE.md says. Atelier's hook does the enforcing.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "../..");
const read = (p: string) => readFileSync(path.join(ROOT, p), "utf8");
const CANON = ["engine/", "app/api/", "lib/kb/", "auth/", "raw/"];
const ATELIER_DEFAULTS = ["Edit(/auth/**)", "Edit(/api/**)", "Edit(/payments/**)", "Edit(/lib/shared/**)"];

describe("protected-path locks", () => {
  it(".claude/lane-rules.json protects exactly Canon's five paths", () => {
    const rules = JSON.parse(read(".claude/lane-rules.json")) as { protected: string[] };
    expect(Object.keys(rules)).toEqual(["protected"]);
    expect(rules.protected).toEqual(CANON);
  });

  it(".claude/settings.json holds Atelier's four defaults and nothing secret-shaped", () => {
    const text = read(".claude/settings.json");
    const settings = JSON.parse(text) as { permissions?: { deny?: string[] } };
    for (const rule of ATELIER_DEFAULTS) expect(settings.permissions?.deny, rule).toContain(rule);
    expect(text).not.toMatch(/sk-ant-|api[_-]?key|token|secret|password/i);
  });

  it("CLAUDE.md lists the same paths and points at both lock files", () => {
    const md = read("CLAUDE.md");
    const section = md.slice(md.indexOf("## Protected paths"), md.indexOf("\n## ", md.indexOf("## Protected paths") + 1));
    for (const p of CANON) expect(section).toContain(`\`${p}\``);
    expect(section).toContain(".claude/lane-rules.json");
    expect(section).toContain(".claude/settings.json");
  });

  it("the lock files are committed, not ignored", () => {
    const ignore = read(".gitignore");
    expect(ignore).not.toMatch(/^\.claude\/?$|^\.claude\/settings\.json$|^\.claude\/lane-rules\.json$/m);
  });
});
