/**
 * Icon and label alignment (docs/specs/icon-label-alignment.md), measured in
 * Chromium, WebKit and Firefox at 2x, in both themes, at four widths. It also
 * saves a 2x shot of every pair it measures to .atelier/alignment-shots/.
 * Chromium and WebKit run with `npm run test:storybook`. Firefox runs with
 * `npm run test:storybook:firefox`, by the owner, and a Firefox miss is
 * recorded, never a failure.
 */
import { expect, type Locator } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { UNBREAKABLE_TITLE } from "../../stories/answer/hand-made.ts";
import { fontsReady, measure, TOLERANCE, type Measure } from "./alignment.ts";
import { openSources, sourcesLine, test, THEMES } from "./fixtures.ts";

test.use({ deviceScaleFactor: 2 });

const WIDTHS = [375, 768, 900, 1280] as const;
const TAG = { icon: ".cds--tag__custom-icon svg", label: ".cds--tag__label", edge: true };
const INDICATOR = { icon: "svg", edge: false };
const CONFLICTING = (card: Locator) => card.locator(".cds--tag", { hasText: "Conflicting" }).first();

type Pair = { story: string; root: (card: Locator) => Locator; parts: { icon?: string; label?: string; edge: boolean }; tag?: "conflicting" | "confidence" };
const PAIRS: Pair[] = [
  { story: "answered-sources-disagree", root: CONFLICTING, parts: TAG, tag: "conflicting" },
  { story: "answered-conflict-title-with-no-colon", root: CONFLICTING, parts: TAG, tag: "conflicting" },
  { story: "answered-conflict-title-unbreakable", root: CONFLICTING, parts: TAG, tag: "conflicting" },
  { story: "answered-another-source-disagrees", root: (card) => sourcesLine(card), parts: { icon: "svg", label: "span", edge: false } },
  { story: "answered-old-policy", root: (card) => card.locator("figcaption .cds--icon-indicator").first(), parts: INDICATOR },
  { story: "copied", root: (card) => card.getByRole("status").locator(".cds--icon-indicator"), parts: INDICATOR },
  { story: "copy-blocked", root: (card) => card.getByRole("status").locator(".cds--icon-indicator"), parts: INDICATOR },
  { story: "answered-medium-confidence", root: (card) => card.locator(".cds--tag", { hasText: /confidence$/ }), parts: { label: TAG.label, edge: true }, tag: "confidence" },
];

/** What a measure says against the SPEC's rules, as one sentence per miss. */
function misses(story: string, m: Measure, tag?: Pair["tag"]): string[] {
  const out: string[] = [];
  const off = (what: string, value: number | null) => value !== null && Math.abs(value) > TOLERANCE && out.push(`${story}: ${what} is ${value.toFixed(2)}px off`);
  off("icon ink centroid", m.iconError);
  if (m.lines === 1) off("cap band in its container", m.containerError);
  if (tag === "conflicting" && m.lines === 1 && Math.abs(m.height - 24) > TOLERANCE) out.push(`${story}: one-line tag is ${m.height.toFixed(2)}px tall, not 24`);
  if (tag === "confidence" && m.height < 24 - TOLERANCE) out.push(`${story}: confidence tag is ${m.height.toFixed(2)}px tall, under 24`);
  if (m.lines > 1 && !m.inkInside) out.push(`${story}: a wrapped line's text is outside the border`);
  // The end gives the text what the start gives its first content, at that height and curve included. The floor comes from the pill's own geometry.
  if (m.cornerClearance !== null && m.clearanceFloor !== null && m.cornerClearance < m.clearanceFloor - 0.05) out.push(`${story}: the ink is ${m.cornerClearance.toFixed(2)}px from the pill's right outline, corner curve included, under the start side's ${m.clearanceFloor.toFixed(2)}`);
  const unbreakable = story.endsWith("unbreakable");
  if (!unbreakable && m.midWordBreaks.length > 0) out.push(`${story}: breaks inside a word`);
  return out;
}

for (const mode of Object.keys(THEMES) as (keyof typeof THEMES)[]) {
  for (const width of WIDTHS) {
    test(`pairs 1 to 3 and the confidence tag, ${mode}, ${width}px`, async ({ page, openStory }, info) => {
      test.setTimeout(PAIRS.length * 15_000);
      await page.setViewportSize({ width, height: 900 });
      const shots = `.atelier/alignment-shots/${info.project.name}`;
      mkdirSync(shots, { recursive: true });
      const problems: string[] = [];
      const results: Record<string, Measure> = {};
      for (const pair of PAIRS) {
        await openStory(`answer-answer-card--${pair.story}`, mode);
        if (await sourcesLine(page).count()) await openSources(page);
        await fontsReady(page);
        const root = pair.root(page.getByRole("article"));
        await root.screenshot({ path: `${shots}/${pair.story}.${mode}.${width}.png` });
        const m = await measure(root, pair.parts);
        results[pair.story] = m;
        problems.push(...misses(pair.story, m, pair.tag));
        // F2 (docs/specs/icon-label-alignment/after-375.light@2x.png): the 74-character tag broke after "between". Inside the AI card the quote is narrower, so it breaks one word sooner.
        if (pair.story === "answered-conflict-title-with-no-colon" && width === 375 && !m.lineTexts[0]?.trimEnd().endsWith("timing differs")) problems.push(`${pair.story}: breaks after "${m.lineTexts[0]}", it should break after "timing differs"`);
        if (pair.story.endsWith("unbreakable")) {
          const inside = m.midWordBreaks.filter((i) => i >= "Conflicting: ".length);
          if (width === 375) expect(inside, "a break inside the unbreakable string").not.toEqual([]);
          expect(m.midWordBreaks, "no break inside the prefix").toEqual(inside);
          expect(m.height, `${width}: the tag's text is never cut short`).toBeGreaterThan(0);
        }
      }
      const supported = Object.values(results)[0]!.textBoxSupported;
      writeFileSync(`${shots}/${mode}.${width}.json`, JSON.stringify({ textBoxTrim: supported, results, problems }, null, 2));
      info.annotations.push({ type: "text-box trim-both cap alphabetic supported", description: String(supported) });
      if (info.project.name === "firefox") info.annotations.push({ type: "firefox misses", description: problems.join("; ") || "none" });
      else expect(problems).toEqual([]);
    });
  }
}

// The fallback mixin on its own, in Chromium, by the same rules and tolerance. Its numbers go in the PR.
// A miss is the owner's call (the SPEC's Open questions), so it is recorded and never fails the run.
test("the fallback mixin alone, measured by the same rules", async ({ page, openStory }, info) => {
  test.skip(info.project.name !== "chromium", "the fallback is measured in Chromium only");
  const shots = `.atelier/alignment-shots/${info.project.name}`;
  mkdirSync(shots, { recursive: true });
  const results: Record<string, { measure: Measure; misses: string[] }> = {};
  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await openStory("answer-answer-card--conflicting-tag-fallback");
    await fontsReady(page);
    const tag = page.locator(".cds--tag");
    await tag.screenshot({ path: `${shots}/conflicting-tag-fallback.light.${width}.png` });
    const m = await measure(tag, TAG);
    results[width] = { measure: m, misses: misses("conflicting-tag-fallback", m, "conflicting") };
  }
  writeFileSync(`${shots}/fallback.json`, JSON.stringify(results, null, 2));
  info.annotations.push({ type: "fallback", description: JSON.stringify(results) });
});

test("the tag text is never ellipsized, at 375, 900 and 1280", async ({ page, openStory }) => {
  for (const width of [375, 900, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const story of ["answered-conflict-title-with-no-colon", "answered-conflict-title-unbreakable"]) {
      await openStory(`answer-answer-card--${story}`);
      const label = CONFLICTING(page.getByRole("article")).locator(TAG.label);
      expect(await label.evaluate((el) => getComputedStyle(el).textOverflow), story).toBe("clip");
      expect(await label.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), `${story} at ${width}`).toBe(true);
    }
  }
});

test("the unbreakable title is the whole tag", async ({ page, openStory }) => {
  await openStory("answer-answer-card--answered-conflict-title-unbreakable");
  await expect(CONFLICTING(page.getByRole("article"))).toHaveText(`Conflicting: ${UNBREAKABLE_TITLE}`);
});

test("no pair's accessible name, role or announcement changes", async ({ page, openStory }, info) => {
  test.skip(info.project.name !== "chromium", "the snapshot is Chromium's; the pairs are measured in every engine above");
  for (const { story } of PAIRS) {
    await openStory(`answer-answer-card--${story}`);
    if (await sourcesLine(page).count()) await openSources(page);
    await expect(page.getByRole("article")).toMatchAriaSnapshot({ name: `${story}.aria.yml` });
  }
});
