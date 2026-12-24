/**
 * Why one eval question passed or failed (docs/specs/s8-eval-question.md), inside the real app shell, on the built Storybook.
 * Run with `npm run test:storybook -- tests/storybook/eval-question.spec.ts`.
 */
import { expect, type Locator } from "@playwright/test";
import { test as base } from "./fixtures.ts";

const RUG = "Can I swap my rug for a different size?";
const NEVER_FOUND = "Canon never found the rule that answers this, so it handed off to a person.";
const FAILED = {
  "never-found": NEVER_FOUND,
  "answered-from-other-rules": "Canon never found the rule that answers this, and answered from other rules.",
  "had-the-rule": "Canon had the right rule in front of it, and still handed off to a person.",
  "quoted-the-rule": "Canon had the right rule and quoted it, but the answer didn't pass this test.",
  "no-rule-named": "Canon answered, but what it said didn't pass this test.",
  "should-have-handed-off": "The documents don't cover this, but Canon answered anyway.",
  "leak": "Canon quoted another company's document.",
  "no-reply": "The model didn't send a usable reply, so Canon handed off to a person.",
  "found-some": "Canon found only some of the rules that answer this.",
  "budget": "Canon handed off to a person, but what it said didn't pass this test.",
  "quote-check": "Canon had the right rule, but couldn't back its answer with an exact quote, so it handed off to a person.",
};
const PASSED = {
  "passed": "Canon found the right rule and answered from it.",
  "handed-off-right": "The documents don't cover this, so Canon handed off to a person, as it should.",
};

const test = base.extend<{ open: (state: string) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    await use(async (state) => {
      await openStory(`evals-evals-page--${state}`);
      return page.locator("#storybook-root main");
    });
  },
});
const title = (root: Locator) => root.getByRole("heading", { level: 1 });
const line = (root: Locator) => root.getByRole("button", { name: "See the evidence" });

for (const [verdict, states] of [["Failed this test", FAILED], ["Passed this test", PASSED]] as const) {
  for (const [state, sentence] of Object.entries(states)) {
    test(`verdict: ${state} says "${verdict}" beside its icon, then why`, async ({ open }) => {
      const root = await open(`question-${state}`);
      const words = root.locator(".cds--icon-indicator", { hasText: verdict });
      await expect(words).toBeVisible();
      await expect(words.locator("svg")).toHaveCount(1);
      await expect(root.getByText(sentence, { exact: true })).toBeVisible();
      await expect(line(root)).toHaveAttribute("aria-expanded", "false");
    });
  }
}

test("evidence: from the list to the rug's sentence, then the rule it needed, and back", async ({ page, open }) => {
  const root = await open("every-question");
  await root.getByRole("link", { name: RUG }).press("Enter");
  await expect(title(root)).toHaveText(RUG);
  await expect(title(root)).toBeFocused();
  await expect(root.getByText(NEVER_FOUND)).toBeVisible();
  await expect(root.getByText("Wrong in all 10 runs so far.")).toBeVisible();
  await expect(root.getByText("We don't offer direct exchanges.")).toBeHidden();
  await line(root).press("Enter");
  await expect(line(root)).toHaveAttribute("aria-expanded", "true");
  await expect(root.getByText("We don't offer direct exchanges.")).toBeVisible();
  await expect(root.getByRole("heading", { level: 2 })).toHaveText(["The rule it needed", "Why it handed off, in its own words", /^The \d rules it read instead$/]);
  await expect(root.getByText(/^No quotes to check\. [\d,]+ tokens in, \d+ out\. \$0\.\d{4}\.$/)).toBeVisible();
  await line(root).press("Enter");
  await expect(root.getByText("We don't offer direct exchanges.")).toBeHidden();
  await root.getByRole("link", { name: "Every question" }).press("Enter");
  await expect(title(root)).toHaveText("Every question");
  await expect(title(root)).toBeFocused();
  await expect(page.locator("#storybook-root main li")).toHaveCount(49);
});

test("evidence: an answer shows what it said and quoted, and names no part it doesn't have", async ({ open }) => {
  const right = await open("question-passed");
  await line(right).click();
  await expect(right.getByRole("heading", { level: 2 })).toHaveText([/^The rules? it needed$/, "What Canon answered", "What it quoted", /^The (one rule|\d rules) it read$/]);
  await expect(right.getByText(/^Quote check: passed, 1 attempt\./)).toBeVisible();
  const off = await open("question-handed-off-right");
  await line(off).click();
  await expect(off.getByRole("heading", { level: 2, name: /needed|quoted/ })).toHaveCount(0);
  const budget = await open("question-budget");
  await line(budget).click();
  await expect(budget.getByText("It read no rules.")).toBeVisible();
  const none = await open("question-no-reply");
  await line(none).click();
  await expect(none.getByText("It read no rules.")).toBeVisible();
  await expect(none.getByRole("heading", { level: 2, name: "Why it handed off", exact: true })).toBeVisible();
});

test("evidence: a failed question opens with what the test objected to, unless the page already says it", async ({ open }) => {
  const objected = (root: Locator) => root.getByRole("heading", { level: 2, name: "What the test objected to" });
  for (const [state, words] of [
    ["quoted-the-rule", "Canon quoted the right words, but not from the document the test looked for."],
    ["answered-from-other-rules", 'The answer left out "1 hour".'],
    ["no-rule-named", /^The answer had to say one of these, and said none: "not provided", /],
    ["budget", "The test expected an answer, not a handoff."],
  ] as const) {
    const root = await open(`question-${state}`);
    await expect(objected(root)).toBeHidden();
    await line(root).click();
    await expect(root.getByRole("heading", { level: 2 }).first()).toHaveText("What the test objected to");
    await expect(root.getByRole("listitem").filter({ hasText: words })).toBeVisible();
  }
  for (const state of ["never-found", "had-the-rule", "should-have-handed-off", "leak", "no-reply", "quote-check", "passed", "handed-off-right"]) {
    const root = await open(`question-${state}`);
    await line(root).click();
    await expect(root.getByText(/^(Quote check: |No quotes to check)/)).toBeVisible();
    await expect(objected(root)).toHaveCount(0);
  }
});

test("evidence: an older run says the rule is the one it needs today, and the first has no history", async ({ open }) => {
  const root = await open("question-first-run");
  await expect(root.getByText("First run with this question.")).toBeVisible();
  await line(root).click();
  await expect(root.getByRole("heading", { level: 2, name: "The rule it needs today" })).toBeVisible();
  const list = root.getByRole("link", { name: "Every question" });
  await expect(list).toHaveAttribute("href", /\?run=2026-11-22T21-28-45-565Z-anthropic&show=questions$/);
  await list.click();
  await expect(root.getByRole("listitem")).toHaveCount(26);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`evidence: opens ${reducedMotion === "reduce" ? "at once with reduced motion" : "over 400ms"}`, async ({ page, open }) => {
    await page.emulateMedia({ reducedMotion });
    const root = await open("question-never-found");
    const ms = await line(root).evaluate((button: HTMLElement) => {
      button.click();
      return new Promise<number>((done) => requestAnimationFrame(() => {
        const [motion] = document.getElementById(button.getAttribute("aria-controls")!)!.getAnimations();
        done(Number(motion?.effect?.getTiming().duration ?? 0));
      }));
    });
    expect(ms).toBe(reducedMotion === "reduce" ? 0 : 400);
  });
}

test("a question asked about another day says which, and one asked about the usual day doesn't", async ({ open }) => {
  await expect((await open("question-other-day")).getByText(/^As of /)).toHaveCount(1);
  await expect((await open("question-never-found")).getByText(/^As of /)).toHaveCount(0);
});

test("a question that isn't in the run opens the list, and loading, a failure and a sign-in say so", async ({ page, open }) => {
  await expect(title(await open("question-not-in-the-run"))).toHaveText("Every question");
  const loading = await open("question-loading");
  await expect(loading.locator("[data-loading]")).toBeAttached();
  await expect(page.getByRole("status").filter({ hasText: "Loading the question" })).toBeAttached();
  const failed = await open("question-failed-to-load");
  await expect(failed.getByText("The question didn't load", { exact: true })).toBeVisible();
  await failed.getByRole("button", { name: "Try again" }).press("Enter");
  await expect(failed.getByText(NEVER_FOUND)).toBeVisible();
  await expect(title(failed)).toBeFocused();
  const out = await open("question-signed-out");
  await expect(out.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", /callbackUrl=%2Fhalden-goods%2Fevals%3Fquestion%3Dhg-08$/);
});

test("no state scrolls sideways at 320px, open or closed", async ({ page, open }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 320, height: 640 });
  for (const state of [...Object.keys(FAILED), ...Object.keys(PASSED), "first-run", "other-day", "longest-reason", "loading", "failed-to-load"]) {
    const root = await open(`question-${state}`);
    if (await line(root).count()) {
      await line(root).click();
      // The fold hides what sticks out, so its own width is measured too, once it is still.
      const cut = await line(root).evaluate(async (button) => {
        const fold = document.getElementById(button.getAttribute("aria-controls")!)!;
        await Promise.all(fold.getAnimations({ subtree: true }).map((motion) => motion.finished));
        return fold.scrollWidth - fold.clientWidth;
      });
      expect(cut, `${state}, inside the evidence`).toBeLessThanOrEqual(0);
    }
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), state).toBeLessThanOrEqual(320);
  }
});
