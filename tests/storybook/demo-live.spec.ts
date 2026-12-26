/**
 * The public demo's Ask page with live questions on (docs/specs/live-demo.md), inside the real app shell, on the built
 * Storybook. Run with `npm run test:storybook`. The same walk on the finished build is in tests/hosted/live.spec.ts.
 */
import { expect, type Locator } from "@playwright/test";
import { test as base } from "./fixtures.ts";

const STATES = ["default", "used-up", "no-money", "not-working", "one-off-error", "too-fast", "questions-not-loaded"] as const;
type State = (typeof STATES)[number] | "answered" | "used-up-when-asked" | "not-working-when-asked" | "signed-out" | "works-again" | "works-again-on-return" | "no-money-later" | "recorded-lost";
const TITLES = {
  "used-up": "You've asked today's 10 questions.",
  "no-money": "The demo has used today's budget for live answers.",
  "not-working": "Live answers aren't working right now.",
} as const;
const LEAD = "Ask about Halden Goods' policies. Canon answers only from its documents, and quotes them.";
const HINT = "Your question goes to Claude, an AI model made by Anthropic. Don't include anything private. You can ask 10 a day.";

const test = base.extend<{ open: (state: State) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    await use(async (state) => {
      await openStory(`ask-demo-live--${state}`);
      return page.locator("#storybook-root");
    });
  },
});

const box = (root: Locator) => root.getByRole("textbox", { name: "Your question" });
const askButton = (root: Locator) => root.getByRole("button", { name: "Ask", exact: true });
const tries = (root: Locator) => root.getByRole("region", { name: "Or try one of these" }).getByRole("button");
const recorded = (root: Locator) => root.getByRole("group", { name: "Suggested questions" }).getByRole("listitem").getByRole("button");
const result = (root: Locator) => root.getByRole("group", { name: /^(Answer to|Result)/ });

test("opens on the box, says where a question goes, and suggests five that only fill the box", async ({ page, open }) => {
  const root = await open("default");
  await expect(root).toContainText(LEAD);
  await expect(root).toContainText(HINT);
  await expect(root).not.toContainText(/recorded|Sign in/i);
  await expect(tries(root)).toHaveCount(5);
  const question = (await tries(root).nth(1).textContent())!;
  await tries(root).nth(1).click();
  await expect(box(root)).toHaveValue(question);
  await expect(box(root)).toBeFocused();
  await page.waitForTimeout(300);
  await expect(askButton(root), "nothing was sent").toBeVisible();
  await askButton(root).click();
  await expect(root.getByRole("heading", { level: 1, name: question })).toBeVisible();
  await expect(result(root)).toHaveAccessibleName(`Answer to: ${question}`);
  await expect(root).toContainText(/rules searched, .* quoted/);
});

test("the way to an empty company of one's own stays", async ({ open }) => {
  await expect((await open("default")).getByRole("link", { name: "start with an empty company" })).toBeVisible();
});

for (const state of ["used-up", "no-money", "not-working"] as const) {
  test(`${state}: said as the page opens, with Ask off and the recorded answers in place of the suggestions`, async ({ page, open }) => {
    const root = await open(state);
    const notice = root.locator(".cds--inline-notification");
    await expect(notice).toContainText(TITLES[state]);
    if (state === "not-working") await expect(notice).not.toContainText("You can ask again");
    else await expect(notice).toContainText(/You can ask again .* your time \(midnight UTC\)\.$/);
    await expect(notice, "there is no question to keep yet").not.toContainText("Your question stays");
    await expect(tries(root)).toHaveCount(0);
    await expect(root).toContainText("These answers were recorded earlier.");
    await box(root).fill("Can I return a rug?");
    await expect(askButton(root)).toHaveAttribute("aria-disabled", "true");
    // Playwright won't press a button that says it is disabled.
    await askButton(root).click({ force: true });
    await page.waitForTimeout(200);
    await expect(box(root)).toHaveValue("Can I return a rug?");

    const picked = recorded(root).nth(1);
    const question = (await picked.innerText()).split("\n")[0]!;
    await picked.click();
    await expect(result(root)).toBeFocused();
    await expect(result(root)).toHaveAccessibleName(`Answer to: ${question}`);
    await expect(root).toContainText(/This answer was recorded/);
    await expect(root, "nobody watched it being made").not.toContainText("rules searched");
    await root.getByRole("button", { name: "Ask another question" }).click();
    await expect(recorded(root).nth(1)).toBeFocused();
    await expect(notice).toContainText(TITLES[state]);
    await expect(box(root)).toHaveValue("Can I return a rug?");
  });
}

for (const [state, title] of [["used-up-when-asked", TITLES["used-up"]], ["not-working-when-asked", TITLES["not-working"]]] as const) {
  test(`${state}: the question comes back in its box, Ask is off and the recorded answers show`, async ({ open }) => {
    const root = await open(state);
    await expect(root.locator(".cds--inline-notification")).toContainText(title);
    await expect(box(root)).toHaveValue("When will my sofa ship?");
    await expect(askButton(root)).toBeFocused();
    await expect(askButton(root)).toHaveAttribute("aria-disabled", "true");
    await expect(result(root)).toHaveCount(0);
    await expect(recorded(root).first()).toBeVisible();
  });
}

test("a limit that passes: the page finds out by itself, keeps what was typed, and Ask has the focus the list had", async ({ open }) => {
  const root = await open("works-again");
  await box(root).fill("When will my sofa ship?");
  await recorded(root).first().focus();
  await expect(root.locator(".cds--inline-notification")).toHaveCount(0);
  await expect(tries(root)).toHaveCount(5);
  await expect(askButton(root)).toBeFocused();
  await askButton(root).click();
  await expect(result(root)).toHaveAccessibleName("Answer to: When will my sofa ship?");
});

test("a limit that passes while a recorded answer is read leaves the answer there, and the box is open after it", async ({ page, open }) => {
  const root = await open("works-again");
  await recorded(root).first().click();
  await expect(result(root)).toBeFocused();
  await page.waitForTimeout(2500);
  await expect(result(root)).toBeVisible();
  await root.getByRole("button", { name: "Ask another question" }).click();
  await expect(tries(root)).toHaveCount(5);
  await expect(root.locator(".cds--inline-notification")).toHaveCount(0);
});

test("coming back to the tab looks again", async ({ page, open }) => {
  const root = await open("works-again-on-return");
  await expect(tries(root)).toHaveCount(0);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(tries(root)).toHaveCount(5);
});

test("a newer limit takes the place of the one a question met", async ({ open }) => {
  const root = await open("no-money-later");
  await expect(root.locator(".cds--inline-notification")).toContainText(TITLES["no-money"]);
  await expect(root.locator(".cds--inline-notification")).toHaveCount(1);
});

test("back from a recorded answer, the limit isn't announced again", async ({ page, open }) => {
  const root = await open("no-money");
  const alert = root.getByRole("alert").filter({ hasText: TITLES["no-money"] });
  await expect(alert).toHaveCount(1);
  await recorded(root).first().click();
  await expect(result(root)).toBeFocused();
  await root.getByRole("button", { name: "Ask another question" }).click();
  await expect(recorded(root).first()).toBeFocused();
  for (let i = 0; i < 10; i++) {
    expect(await alert.count()).toBe(0);
    await page.waitForTimeout(150);
  }
});

test("a recorded answer that can't be fetched says nothing about using up a question", async ({ open }) => {
  const root = await open("recorded-lost");
  await recorded(root).first().click();
  await expect(root).toContainText("The connection to Canon was lost.");
  await expect(root).not.toContainText("may still count");
});

test("a one-off error keeps Ask again, and the suggestions", async ({ open }) => {
  const root = await open("one-off-error");
  await expect(root).toContainText("Something went wrong on Canon's side. This attempt didn't use up a question.");
  await expect(tries(root)).toHaveCount(5);
  await root.getByRole("button", { name: "Ask again" }).click();
  await expect(result(root)).toContainText("Quoted from source");
});

test("nobody is asked to sign in, whatever comes back", async ({ open }) => {
  const root = await open("signed-out");
  await expect(root).toContainText("The demo has ended. Reload the page.");
  await expect(root).not.toContainText(/sign in/i);
});

test("no state scrolls sideways at 375px", async ({ page, open }) => {
  test.setTimeout(STATES.length * 10_000);
  await page.setViewportSize({ width: 375, height: 667 });
  for (const state of STATES) {
    await open(state);
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), state).toBeLessThanOrEqual(375);
  }
});
