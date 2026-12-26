/**
 * Watching Canon work (docs/specs/slower-steps.md), inside the real app shell, on the built Storybook. Run with
 * `npm run test:storybook`. The steps' words and their time are in tests/app/watch.test.ts too, without a browser.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { sourcesLine, test as base, THEMES } from "./fixtures.ts";

const STATES = [
  "no-steps-yet", "searching", "picking", "writing", "one-rule", "long-rules", "longest-question", "writing-again", "writing-again-other", "writing-again-late", "checking",
  "no-rule-matched", "still-working", "answered", "answered-with-four", "answered-sources-disagree", "handed-off", "not-read", "failed-halfway", "lost-halfway", "limit-halfway",
] as const;
type State = (typeof STATES)[number] | "play" | "all-at-once" | "held" | "held-failure" | "late-on-news";
/** The steps before the last take 6 seconds. */
const AFTER_THE_STEPS = { timeout: 9000 };
const SOFA = "When will my sofa ship?";
const RULE = "Processing times";

const test = base.extend<{ open: (state: State, mode?: keyof typeof THEMES) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    // Everything any live region says, in order.
    await page.addInitScript(() => {
      const said: string[] = ((window as unknown as { said: string[] }).said = []);
      new MutationObserver((changes) => {
        for (const { target } of changes) {
          const region = (target instanceof Element ? target : target.parentElement)?.closest("[role=status], [role=alert], [aria-live=polite], [aria-live=assertive]");
          const text = region?.textContent?.trim();
          if (text) said.push(text);
        }
      }).observe(document, { subtree: true, childList: true, characterData: true });
    });
    await use(async (state, mode) => {
      await openStory(`ask-watching--${state}`, mode);
      return page.locator("#storybook-root");
    });
  },
});

const box = (root: Locator) => root.getByRole("textbox", { name: "Your question" });
const heading = (root: Locator) => root.getByRole("heading", { level: 1 });
const result = (root: Locator) => root.getByRole("group", { name: /^(Answer to|Result)/ });
const rules = (root: Locator) => root.getByRole("list", { name: "Rules Canon picked" }).getByRole("listitem");
/** The rules whose check is there in place of their spinner. */
const checked = (root: Locator) => root.getByRole("list", { name: "Rules Canon picked" }).locator("li [aria-hidden=true] > svg").evaluateAll((all) => all.filter((el) => Number(getComputedStyle(el).opacity) > 0.99).length);
const line = (root: Locator) => root.locator(".cds--inline-loading__text");
const heard = (page: Page) => page.evaluate(() => (window as unknown as { said: string[] }).said);
const ask = async (root: Locator) => {
  await box(root).fill(SOFA);
  await root.getByRole("button", { name: "Ask", exact: true }).click();
};
const release = (page: Page) => page.evaluate(() => (window as unknown as { releaseReply: () => void }).releaseReply());

test("no state scrolls sideways at 375px", async ({ page, open }) => {
  test.setTimeout(STATES.length * 10_000);
  await page.setViewportSize({ width: 375, height: 667 });
  // Only the look counts here, so the page's clock is hurried through the steps.
  await page.clock.install();
  for (const state of STATES) {
    let there = false;
    const opened = open(state).finally(() => (there = true));
    // The clock can't be moved while the page is changing.
    while (!there) await page.clock.runFor(200).catch(() => {});
    await opened;
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), state).toBeLessThanOrEqual(375);
  }
});

test("the question is the heading, has the focus, and the rules under the step have their titles and their words", async ({ open }) => {
  const root = await open("writing");
  await expect(heading(root)).toHaveText(SOFA);
  await expect(heading(root)).toBeFocused();
  await expect(box(root)).toHaveCount(0);
  await expect(line(root)).toHaveText("Reading 8 rules and writing an answer");
  await expect(rules(root)).toHaveCount(8);
  await expect(rules(root).first()).toContainText(RULE);
  await expect(rules(root).first()).toContainText("Furniture and large items ship within 5 business days");
});

test("on a phone, a question longer than the screen still shows what Canon does", async ({ open, page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  const root = await open("longest-question");
  await expect(line(root)).toBeInViewport();
  await expect(rules(root).first()).toBeInViewport();
});

test("a screen reader hears each step once and in order, and never the rules", async ({ open, page }) => {
  const root = await open("play");
  await ask(root);
  await expect(result(root)).toBeFocused({ timeout: 15_000 });
  await page.waitForTimeout(500);
  const steps = ["Searching 39 rules", "Picking the rules that could answer it", "Reading 8 rules and writing an answer", "Checking the quotes, word for word"];
  const said = await heard(page);
  expect(said.filter((text) => text !== "Asking…")).toEqual(steps);
  expect(said.join()).not.toContain(RULE);
});

test("the rules come in one after the other, 110 ms apart, and at once for someone who asked for less motion", async ({ open, page }) => {
  const delays = (root: Locator) => rules(root).evaluateAll((all) => all.map((el) => { const s = getComputedStyle(el); return s.animationName === "none" ? "none" : s.animationDelay; }));
  expect(await delays(await open("writing"))).toEqual(["0s", "0.11s", "0.22s", "0.33s", "0.44s", "0.55s", "0.66s", "0.77s"]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await delays(await open("writing"))).toEqual(Array(8).fill("none"));
});

test("every picked rule spins until Canon has read it, and gets its check in no order, 0.7 to 3.5 seconds in", async ({ open, page }) => {
  const spinners = (root: Locator) => rules(root).locator(".cds--loading");
  let root = await open("picking");
  await expect(spinners(root)).toHaveCount(8);
  expect(await checked(root)).toBe(0);
  root = await open("writing");
  // The spinner goes as the check comes: the same animation at the same time, one of them backwards.
  const swaps = await rules(root).locator("span[aria-hidden=true]").evaluateAll((all) => all.map((mark) => [...mark.children].map((el) => { const s = getComputedStyle(el); return [parseFloat(s.animationDelay), s.animationDirection]; })));
  const times = [1.51, 0.72, 2.16, 1.08, 2.95, 1.87, 3.49, 2.52];
  expect(swaps).toEqual(times.map((time) => [[time, "reverse"], [time, "normal"]]));
  await expect.poll(() => checked(root)).toBe(8);
  expect(await rules(root).locator(".cds--inline-loading").evaluateAll((all) => all.map((el) => Math.round(Number(getComputedStyle(el).opacity) * 100)))).toEqual(Array(8).fill(0));
  // An answer that is written again is written from rules Canon has read.
  root = await open("writing-again");
  expect(await checked(root)).toBe(8);
  await expect(spinners(root)).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  root = await open("writing");
  expect(await spinners(root).evaluateAll((all) => all.map((el) => getComputedStyle(el).animationName))).toEqual(Array(8).fill("none"));
  await expect(root.locator(".cds--loading").first()).not.toHaveCSS("animation-name", "none");
  await expect.poll(() => checked(root)).toBe(8);
});

test("back while Canon picks, the checks still come one by one, and back while it reads they are there", async ({ open, page }) => {
  const root = await open("play");
  await ask(root);
  await expect(line(root)).toHaveText("Picking the rules that could answer it");
  await menu(root, "Wiki");
  await menu(root, "Ask");
  await expect(line(root)).toHaveText("Reading 8 rules and writing an answer");
  expect(await checked(root)).toBeLessThan(8);
  await page.waitForTimeout(500);
  await menu(root, "Wiki");
  await menu(root, "Ask");
  await expect(rules(root)).toHaveCount(8);
  expect(await checked(root)).toBe(8);
});

test("with the answer, all the rules fold away in 400 ms and its sources are closed", async ({ open, page }) => {
  const root = await open("held");
  await page.evaluate(() => {
    const folds: unknown[] = ((window as unknown as { folds: unknown[] }).folds = []);
    document.addEventListener("animationstart", ({ target }) => {
      if (!(target instanceof HTMLElement) || !target.matches("[aria-hidden=true]:has(li)")) return;
      folds.push({ took: getComputedStyle(target).animationDuration, rules: target.querySelectorAll("li").length, spinners: target.querySelectorAll(".cds--loading").length });
    });
  });
  await ask(root);
  await expect(line(root)).toHaveText("Checking the quotes, word for word", AFTER_THE_STEPS);
  const before = (await heading(root).boundingBox())!;
  await release(page);
  await expect(result(root)).toBeFocused();
  // The question stays where it was.
  expect((await heading(root).boundingBox())!.y).toBeCloseTo(before.y, 0);
  // Noted as it starts, because it is over before a busy machine looks.
  await expect.poll(() => page.evaluate(() => (window as unknown as { folds: unknown[] }).folds)).toEqual([{ took: "0.4s", rules: 8, spinners: 0 }]);
  await expect(rules(root)).toHaveCount(0);
  await expect(root.getByText("Where Halden ships")).toHaveCount(0);
  await expect(sourcesLine(root)).toHaveAttribute("aria-expanded", "false");
  await expect(root.getByText("39 rules searched, 8 read, 1 quoted", { exact: true })).toBeVisible();
});

test("nothing folds for someone who asked for less motion", async ({ open, page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const root = await open("held");
  await ask(root);
  await expect(line(root)).toHaveText("Checking the quotes, word for word", AFTER_THE_STEPS);
  await release(page);
  await expect(result(root)).toBeFocused();
  await expect(root.getByText("Where Halden ships")).toBeHidden();
});

test("back and forth between the question and its answer, nothing is played again", async ({ open }) => {
  const root = await open("answered");
  await root.getByRole("button", { name: "Ask another question" }).click();
  await expect(box(root)).toHaveValue(SOFA);
  await root.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(result(root)).toBeFocused();
  await expect(root.getByText("Where Halden ships")).toHaveCount(0);
  await expect(sourcesLine(root)).toHaveAttribute("aria-expanded", "false");
});

test("a handoff says none was quoted, and no rule is left", async ({ open }) => {
  const root = await open("handed-off");
  await expect(root.getByText("39 rules searched, 8 read, none quoted", { exact: true })).toBeVisible();
  await expect(root.getByText(RULE)).toHaveCount(0);
  await expect(root.getByRole("button", { name: "Copy for a person" })).toBeVisible();
});

test("steps that take no time hold the answer back by 4.8 seconds at most", async ({ open, page }) => {
  const root = await open("all-at-once");
  await box(root).fill(SOFA);
  const took = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const from = performance.now();
        const seen = setInterval(() => {
          if (!document.querySelector("[data-ask-step=answer]")) return;
          clearInterval(seen);
          resolve(performance.now() - from);
        }, 5);
        [...document.querySelectorAll("button")].find((b) => b.textContent === "Ask")!.click();
      }),
  );
  expect(took).toBeGreaterThan(4700);
  // The page draws the answer after it, on a machine that may be busy.
  expect(took).toBeLessThan(5300);
  await expect(result(root)).toBeFocused();
});

for (const [state, why] of [["failed-halfway", "Something went wrong on Canon's side."], ["lost-halfway", "The connection to Canon was lost."]] as const) {
  test(`${state}: the box is back with the words in it, and why has the focus`, async ({ open }) => {
    const root = await open(state);
    await expect(box(root)).toHaveValue(SOFA);
    await expect(root.getByText(why)).toBeVisible();
    await expect(result(root)).toBeFocused();
    await expect(root.getByText("Where Halden ships")).toHaveCount(0);
  });
}

test("asked again after a failure, its steps show again, and then the answer", async ({ open }) => {
  const root = await open("failed-halfway");
  await root.getByRole("button", { name: "Ask again" }).click();
  await expect(result(root)).toHaveAccessibleName(`Answer to: ${SOFA}`);
  await expect(result(root)).toBeFocused();
});

test("a limit reached halfway: the box is back with the words in it, and Ask has the focus", async ({ open }) => {
  const root = await open("limit-halfway");
  await expect(box(root)).toHaveValue(SOFA);
  await expect(root.getByRole("button", { name: "Ask", exact: true })).toBeFocused();
});

test("a date that was picked is still in its field after a failure", async ({ open }) => {
  const root = await open("failed-halfway");
  await expect(root.getByLabel("Date")).toHaveValue("");
  await root.getByLabel("Date").pressSequentially("12/01/2026");
  await root.getByLabel("Date").press("Tab");
  await root.getByRole("button", { name: "Ask", exact: true }).click();
  await root.getByRole("button", { name: "Ask another question" }).click();
  await expect(root.getByLabel("Date")).toHaveValue("12/01/2026");
});

test("rules that were picked aren't called read when Canon stopped before it read them", async ({ open }) => {
  await expect((await open("not-read")).getByText("39 rules searched, none read, none quoted", { exact: true })).toBeVisible();
});

test("a failure under someone who scrolled down the rules leaves the focus on Ask, and the page where it is", async ({ open, page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  const root = await open("held-failure");
  await ask(root);
  await expect(line(root)).toHaveText("Reading 8 rules and writing an answer");
  await page.mouse.move(180, 400);
  await page.mouse.wheel(0, 450);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  await release(page);
  await expect(root.getByRole("button", { name: "Ask", exact: true })).toBeFocused();
  await expect(box(root)).toHaveValue(SOFA);
});

const menu = (root: Locator, name: "Wiki" | "Ask") => root.getByRole("link", { name, exact: true }).click();

test("back while Canon works: the step it is on isn't said again", async ({ open, page }) => {
  const root = await open("writing");
  await menu(root, "Wiki");
  const before = (await heard(page)).length;
  await menu(root, "Ask");
  await expect(line(root)).toHaveText("Reading 8 rules and writing an answer");
  await page.waitForTimeout(1000);
  expect((await heard(page)).slice(before).join()).not.toContain("Reading");
});

test("back when Canon is a step further: that step is said, once", async ({ open, page }) => {
  const root = await open("play");
  await ask(root);
  await expect(line(root)).toHaveText("Searching 39 rules");
  await menu(root, "Wiki");
  await page.waitForTimeout(3000);
  await menu(root, "Ask");
  await expect(line(root)).toHaveText("Reading 8 rules and writing an answer");
  await expect.poll(async () => (await heard(page)).filter((text) => text.startsWith("Reading")).length).toBe(1);
});

test("Still working isn't said over a step that is news", async ({ open, page }) => {
  const root = await open("late-on-news");
  await ask(root);
  await expect(line(root)).toHaveText("A quote didn't match. Writing it again.", { timeout: 9000 });
  await page.waitForTimeout(3000);
  await expect(line(root)).toHaveText("A quote didn't match. Writing it again.");
  expect((await heard(page)).join()).not.toContain("Still working");
});

test("an answer that came while the person was away is there at once, with nothing folding", async ({ open, page }) => {
  const root = await open("held");
  await ask(root);
  await expect(line(root)).toHaveText("Checking the quotes, word for word", AFTER_THE_STEPS);
  await menu(root, "Wiki");
  await release(page);
  await page.waitForTimeout(500);
  await root.getByRole("link", { name: "Ask", exact: true }).click();
  await expect(result(root)).toBeVisible();
  await expect(root.getByText("Where Halden ships")).toHaveCount(0);
});
