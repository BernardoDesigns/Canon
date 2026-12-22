/**
 * Carbon's own icon and label pairings (docs/specs/icon-label-alignment-carbon.md),
 * measured by the same two rules as the pairings in icon-label-alignment.spec.ts:
 * 2x, both themes, Plex loaded. Every row is record-only (each offset is the owner's
 * call) except the one the owner overrode, "Still working" at 375, which is asserted
 * (criterion 6). The rows are printed as a table and saved to .atelier/alignment-shots/,
 * with a 2x shot of every pairing. Spinners are measured at their rotation centre and
 * shot with animations paused, and the table says so.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { fontsReady, measure, TOLERANCE } from "./alignment.ts";
import { test, THEMES } from "./fixtures.ts";

test.use({ deviceScaleFactor: 2 });

const WIDTHS = [375, 1280] as const;
const COPY = { icon: ".cds--btn__icon", edge: true };
const NOTE = { icon: ".cds--inline-notification__icon", label: ".cds--inline-notification__title", edge: true };
const SPINNER = { icon: ".cds--loading__svg", label: ".cds--inline-loading__text", edge: false, centre: true };
const NAV = { icon: ".cds--side-nav__icon svg", label: ".cds--side-nav__link-text" };
const SHELL = "shell-app-shell--side-nav-open-on-phone";
const COPY_BUTTON = (p: Page) => p.getByRole("button", { name: "Copy for a person" });
const NOTIFICATION = (p: Page) => p.locator(".cds--inline-notification");
const LOADING = (p: Page) => p.locator(".cds--inline-loading");
const NAV_LINK = (p: Page) => p.locator("a.cds--side-nav__link:not(.cds--side-nav__link--current)").first();
const NAV_CURRENT = (p: Page) => p.locator("a.cds--side-nav__link--current");
const AI_LABEL = (p: Page) => p.locator(".cds--ai-label__button");

type Pairing = {
  name: string;
  state: string;
  story: string;
  root: (page: Page) => Locator;
  parts: Parameters<typeof measure>[1];
  /** The owner's override (criterion 6): asserted against Carbon's "Asking" row, within 0.5px at 375 and 0.05px at 1280. */
  override?: true;
};
const pair = (name: string, state: string, story: string, root: Pairing["root"], parts: Pairing["parts"], override?: true): Pairing =>
  ({ name, state, story, root, parts, override });

const PAIRINGS: Pairing[] = [
  pair("4 Copy for a person, failed request", "error", "ask-failed-request--server-error", COPY_BUTTON, COPY),
  pair("4 Copy for a person, live page", "error", "ask-live-page--too-long", COPY_BUTTON, COPY),
  pair("5 side nav link", "side nav", SHELL, NAV_LINK, { ...NAV, edge: false }),
  pair("5 side nav link, selected", "side nav", SHELL, NAV_CURRENT, { ...NAV, edge: true }),
  pair("6 notification, Sources disagree", "error", "answer-answer-card--answered-sources-disagree", NOTIFICATION, NOTE),
  pair("6 notification, demo list error", "error", "ask-demo-list-error--server-error", NOTIFICATION, NOTE),
  pair("6 notification, failed request", "error", "ask-failed-request--server-error", NOTIFICATION, NOTE),
  pair("7 spinner, demo list", "loading", "ask-demo-list--loading", LOADING, SPINNER),
  pair("7 spinner, recorded answer", "loading", "ask-demo-page--answer-loading", LOADING, SPINNER),
  pair("7 spinner, Asking", "loading", "ask-live-page--pending", LOADING, SPINNER),
  pair("7 spinner, Still working", "loading", "ask-live-page--still-working", LOADING, SPINNER, true),
  pair("8 AI label", "AI label", "answer-answer-card--answered", AI_LABEL, { label: ".cds--ai-label__text", edge: true }),
];

const px = (n: number | null, none = "no visible edge") => (n === null ? none : n.toFixed(2));

/** How many lines of text the whole box holds, label and anything beside it: lines are told apart by a gap of over 8px. */
const textLines = (root: Locator) =>
  root.evaluate((box) => {
    const range = document.createRange();
    const rects: DOMRect[] = [];
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      range.selectNodeContents(n);
      rects.push(...range.getClientRects());
    }
    const tops = rects.filter((r) => r.width > 0).map((r) => r.top).sort((a, b) => a - b);
    return tops.filter((t, i) => i === 0 || t - tops[i - 1]! > 8).length;
  });

for (const mode of Object.keys(THEMES) as (keyof typeof THEMES)[]) {
  for (const width of WIDTHS) {
    test(`Carbon's pairings 4 to 8, ${mode}, ${width}px`, async ({ page, openStory }, info) => {
      test.setTimeout(PAIRINGS.length * 15_000);
      await page.setViewportSize({ width, height: 900 });
      const shots = `.atelier/alignment-shots/${info.project.name}`;
      mkdirSync(shots, { recursive: true });
      const rows: string[] = [];
      const readings: Record<string, number | null> = {};
      for (const p of PAIRINGS) {
        await openStory(p.story, mode);
        await fontsReady(page);
        const root = p.root(page);
        const file = `carbon-${p.name.toLowerCase().replace(/\W+/g, "-")}.${mode}.${width}.png`;
        await root.screenshot({ path: `${shots}/${file}`, animations: "disabled" });
        const m = await measure(root, p.parts);
        const boxLines = await textLines(root);
        const notes: string[] = [];
        if (p.parts.centre) notes.push("spinner read at its rotation centre, shot with animations paused");
        if (m.lines > 1) notes.push(`label runs ${m.lines} lines, a true reading`);
        readings[p.name] = m.iconError;
        if (p.override) {
          // The owner's override (criterion 6): pinned to line one when the label wraps, and Carbon's own place on one
          // line. Either way it reads as Carbon's one-line "Asking" does: within 0.5px at 375, equal at 1280.
          const asking = readings["7 spinner, Asking"]!;
          const apart = Math.abs(m.iconError! - asking);
          notes.push(`the owner's override (criterion 6): ${apart.toFixed(2)}px from "Asking", row ${m.height}px tall`);
          // The question's column is 48rem at most (components/ask/steps.module.scss), so this label now wraps at 1280
          // too, where it was one line. The owner's rule for a wrapped label, below, is unchanged.
          expect(m.lines, `the label wraps at ${width}`).toBeGreaterThan(1);
          const limit = width === 375 ? TOLERANCE : 0.05;
          expect(apart, `${p.name} against "Asking", ${width}, ${mode}, ${info.project.name}`).toBeLessThanOrEqual(limit);
        }
        // The container rule reads line one against the whole box, so a box holding more lines than one is not a reading.
        const container = !p.parts.edge
          ? "no visible edge"
          : boxLines > 1 ? `not a one-line reading, the box holds ${boxLines} lines` : px(m.containerError);
        rows.push(`| ${p.name} | ${p.state} | ${mode} | ${width} | ${px(m.iconError, "no icon")} | ${container} | ${notes.join("; ")} |`);
      }
      const head = "| pairing | state | theme | width | icon rule offset (px) | container rule offset (px) | notes |";
      const table = [head, "|---|---|---|---|---|---|---|", ...rows].join("\n");
      writeFileSync(`${shots}/carbon.${mode}.${width}.md`, table);
      console.log(`${info.project.name}\n${table}`);
    });
  }
}
