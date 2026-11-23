/**
 * Every state of the answer card (docs/specs/s4a-answer-card.md), on the built
 * Storybook. Run with `npm run test:storybook`.
 */
import { expect, type Locator } from "@playwright/test";
import { fixtures } from "../../lib/kb/fixtures/index.ts";
import type { Answer } from "../../lib/kb/types.ts";
import { storyUrl, test as base } from "./fixtures.ts";

const STATES = [
  "answered", "answered-multiple-citations", "answered-sources-disagree", "answered-mixed-quotes", "answered-medium-confidence", "answered-old-policy", "answered-mock",
  "explainability-open", "as-of-past-date", "as-of-future-date", "escalated-no-clause", "escalated-failed-check", "escalated-daily-budget",
  "escalated-not-in-demo", "escalated-as-of-past-date", "copied", "copy-blocked", "hover", "focus",
] as const;
type State = (typeof STATES)[number];

const PHONE = { width: 375, height: 667 };
const AI_TILE = ".cds--tile--decorator";

/** `open` shows a state and waits for its play function, which must not fail. */
const test = base.extend<{ open: (state: State) => Promise<Locator> }>({
  open: async ({ page, origin }, use) => {
    await page.addInitScript(() => {
      type Finished = { status: string };
      const w = window as unknown as { __status?: string; __STORYBOOK_ADDONS_CHANNEL__?: { on: (e: string, f: (p: Finished) => void) => void } };
      const timer = setInterval(() => {
        if (!w.__STORYBOOK_ADDONS_CHANNEL__) return;
        clearInterval(timer);
        w.__STORYBOOK_ADDONS_CHANNEL__.on("storyFinished", ({ status }) => (w.__status = status));
      }, 5);
    });
    await use(async (state) => {
      await page.goto(storyUrl(origin, `answer-answer-card--${state}`, "light"));
      const status = await page.waitForFunction(() => (window as unknown as { __status?: string }).__status);
      expect(await status.jsonValue(), `the ${state} story or its play function`).toBe("success");
      return page.getByRole("article");
    });
  },
});

const recorded = (tenant: string, question: string, asOf = "2026-11-22"): Answer =>
  fixtures(tenant).answers.find((e) => e.question === question && e.as_of === asOf)!.answer;

const aiLabel = (card: Locator) => card.getByRole("button", { name: "AI How this was made" });
const quotes = (card: Locator) => card.getByRole("list", { name: "Quotes" }).getByRole("listitem");
const popover = (card: Locator) => card.locator(".cds--ai-label-content");

/** The quotes on the card are exactly the answer's, in order, outside the AI layer. */
async function expectQuotes(card: Locator, answer: Answer) {
  expect(await card.locator("blockquote").allTextContents()).toEqual(answer.citations.map((c) => c.quote));
  expect(await card.locator(`${AI_TILE} blockquote`).count()).toBe(0);
  for (const [i, c] of answer.citations.entries()) {
    const quote = quotes(card).nth(i);
    await expect(quote.getByText(`${i + 1}. Quoted from source`)).toBeVisible();
    await expect(quote.getByText(c.source, { exact: true })).toBeVisible();
  }
}

/** Anything an escalated card must and must not show. `asOf` is the as-of label's text, or null on a "today" card. */
async function expectEscalated(card: Locator, title: string, { modelWrote, asOf = null }: { modelWrote: boolean; asOf?: string | null }) {
  await expect(card.getByRole("heading")).toHaveText(title);
  await expect(card.getByText(/^Answering as of/)).toHaveText(asOf === null ? [] : [asOf]);
  await expect(card.getByText("Reason", { exact: true })).toBeVisible();
  await expect(card.getByRole("button", { name: "Copy for a human" })).toBeVisible();
  await expect(card.locator("blockquote")).toHaveCount(0);
  await expect(card.getByText(/confidence$/)).toHaveCount(0);
  await expect(card.getByText("Sources disagree")).toHaveCount(0);
  await expect(card.getByText("Answer", { exact: true })).toHaveCount(0);
  await expect(card.locator(AI_TILE)).toHaveCount(modelWrote ? 1 : 0);
  await expect(aiLabel(card)).toHaveCount(modelWrote ? 1 : 0);
}

test("no state scrolls sideways on a phone, and every control is at least 44px", async ({ page, open }) => {
  test.setTimeout(STATES.length * 10_000);
  await page.setViewportSize(PHONE);
  for (const state of STATES) {
    const card = await open(state);
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), state).toBeLessThanOrEqual(PHONE.width);
    for (const button of await card.getByRole("button").all()) {
      const height = await button.evaluate((el) => {
        const own = el.getBoundingClientRect().height;
        const around = getComputedStyle(el, "::after");
        return around.position === "absolute" ? own - parseFloat(around.top) - parseFloat(around.bottom) : own;
      });
      expect(height, state).toBeGreaterThanOrEqual(44);
    }
  }
});

test("answered: AI tile, one exact quote, and no tag, marker, label or date", async ({ open }) => {
  const answer = recorded("halden-goods", "Is shipping free?");
  const card = await open("answered");
  await expect(card.getByRole("heading")).toHaveText(answer.question);
  await expect(card.locator(AI_TILE)).toContainText(answer.answer!);
  await expect(aiLabel(card)).toBeVisible();
  await expectQuotes(card, answer);
  await expect(quotes(card).getByText("Shipping costs, version 1")).toBeVisible();
  await expect(card.getByText("Effective from April 10, 2026, 226 days old")).toBeVisible();
  for (const absent of [/confidence$/, "Sources disagree", "Conflicting", /^Answering as of/, /^Old policy/]) await expect(card.getByText(absent)).toHaveCount(0);
  await expect(card.getByRole("link")).toHaveCount(0);
});

test("answered multiple citations: every quote, in the engine's order", async ({ open }) => {
  await expectQuotes(await open("answered-multiple-citations"), recorded("halden-goods", "What's the warranty on a dining table?"));
});

test("answered sources disagree: question, marker, answer, quotes, with both quotes marked the same", async ({ open }) => {
  const answer = recorded("halden-goods", "How long does it take to get my refund after you receive my return?");
  const card = await open("answered-sources-disagree");
  const marker = card.locator(".cds--inline-notification");
  await expect(marker).toContainText("Sources disagree");
  await expect(card.locator(AI_TILE).getByText("Sources disagree", { exact: true })).toHaveCount(0);
  await expectQuotes(card, answer);
  const parts = [card.getByRole("heading"), marker, card.locator(AI_TILE), card.getByRole("list", { name: "Quotes" })];
  const tops = await Promise.all(parts.map(async (p) => (await p.boundingBox())!.y));
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  const looks = [];
  for (const quote of await quotes(card).all()) {
    await expect(quote.getByText("Conflicting", { exact: true })).toBeVisible();
    looks.push(
      await quote.locator("figure").evaluate((el) => {
        const { backgroundColor, borderInlineStart } = getComputedStyle(el);
        const text = getComputedStyle(el.querySelector("blockquote")!);
        return [backgroundColor, borderInlineStart, text.fontSize, text.fontWeight, text.color, el.getBoundingClientRect().width].join();
      }),
    );
  }
  expect(new Set(looks).size).toBe(1);
});

test("answered mixed quotes: only the quotes in the conflict say so", async ({ open }) => {
  const card = await open("answered-mixed-quotes");
  await expect(card.locator(".cds--inline-notification")).toContainText("Sources disagree");
  const refund = recorded("halden-goods", "How long does it take to get my refund after you receive my return?");
  const [terms, shipping] = refund.citations;
  const [other] = recorded("halden-goods", "How many days do I have to return something?").citations;
  await expectQuotes(card, { ...refund, citations: [terms!, other!, shipping!] });
  for (const [i, conflicting] of [true, false, true].entries()) {
    await expect(quotes(card).nth(i).getByText("Conflicting", { exact: true }), `quote ${i + 1}`).toHaveCount(conflicting ? 1 : 0);
  }
});

test("answered medium confidence: a tag with the word", async ({ open }) => {
  const card = await open("answered-medium-confidence");
  await expect(card.locator(".cds--tag")).toHaveText("Medium confidence");
  await expectQuotes(card, recorded("brightwater-labs", "Can I work from Portugal for a few weeks?"));
});

test("answered old policy: old quotes get an icon and the word, newer ones don't", async ({ open }) => {
  const card = await open("answered-old-policy");
  await expectQuotes(card, recorded("halden-goods", "How many days do I have to return something?"));
  await expect(card.locator(".cds--icon-indicator")).toHaveText(Array(2).fill("Old policy: effective from June 1, 2025, 539 days old"));
  await expect(card.locator(".cds--icon-indicator svg")).toHaveCount(2);
  await expect(card.getByText("Effective from March 1, 2026, 266 days old")).toHaveCount(2);
});

test("answered old policy: an old age reads in the quote's own color, an ordinary one stays muted", async ({ open }) => {
  const card = await open("answered-old-policy");
  const color = (part: Locator) => part.evaluate((el) => getComputedStyle(el).color);
  const quoteColor = await color(card.locator("blockquote").first());
  for (const old of await card.locator(".cds--icon-indicator").all()) expect(await color(old)).toBe(quoteColor);
  for (const ordinary of await card.getByText("266 days old").all()) expect(await color(ordinary)).not.toBe(quoteColor);
});

for (const state of ["answered-old-policy", "copied", "copy-blocked"] as const) {
  test(`${state}: where the status label wraps on a phone, its icon sits with the first line`, async ({ page, open }) => {
    await page.setViewportSize(PHONE);
    const card = await open(state);
    for (const status of await card.locator(".cds--icon-indicator").all()) {
      const at = await status.evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el.lastChild!);
        const lines = [...range.getClientRects()];
        const icon = el.querySelector("svg")!.getBoundingClientRect();
        return { lines: lines.length, off: Math.abs((icon.top + icon.bottom) / 2 - (lines[0]!.top + lines[0]!.bottom) / 2) };
      });
      expect(at.lines, "the label should wrap here, or this checks nothing").toBeGreaterThan(1);
      expect(at.off, "pixels between the icon's middle and the first line's").toBeLessThanOrEqual(1);
    }
  });
}

test("answered mock: the popover says no model was called", async ({ open }) => {
  const card = await open("answered-mock");
  await aiLabel(card).click();
  await expect(popover(card).getByText("Mock answer, no model was called")).toBeVisible();
  await expect(popover(card)).not.toContainText("claude");
});

test("explainability open: every fact, inside a phone's screen", async ({ page, open }) => {
  await page.setViewportSize(PHONE);
  const card = await open("explainability-open");
  for (const fact of ["claude-sonnet-5-5", "Passed, 1 attempt", "High", "November 22, 2026", "1,754 in, 430 out", "$0.0082"]) await expect(popover(card).getByText(fact, { exact: true })).toBeVisible();
  const given = popover(card).locator("dt", { hasText: "Clauses given" }).locator("~ dd");
  await expect(given).toHaveCount(8);
  await expect(given.first()).toHaveText("Returns window, version 2");
  const box = (await popover(card).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(PHONE.width);
  // Taller than the screen is fine as long as the page scrolls to its end.
  expect(box.y + box.height).toBeLessThanOrEqual(await page.evaluate(() => document.scrollingElement!.scrollHeight));
});

test("the AI label opens by mouse and keyboard, and Escape closes it, even after a click inside", async ({ page, open }) => {
  const card = await open("answered");
  await aiLabel(card).click();
  await expect(popover(card)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(popover(card)).toBeHidden();
  await expect(aiLabel(card)).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(popover(card)).toBeVisible();
  await popover(card).getByText("claude-sonnet-5-5").click();
  await page.keyboard.press("Escape");
  await expect(popover(card)).toBeHidden();

  await page.keyboard.press("Space");
  await expect(popover(card)).toBeVisible();
});

test.describe("touch", () => {
  test.use({ hasTouch: true, viewport: PHONE });
  test("the AI label opens by a tap just outside its edge, and closes by one elsewhere", async ({ page, open }) => {
    const card = await open("answered");
    const box = (await aiLabel(card).boundingBox())!;
    await page.touchscreen.tap(box.x - 8, box.y + box.height / 2);
    await expect(popover(card)).toBeVisible();
    await card.getByRole("heading").tap();
    await expect(popover(card)).toBeHidden();
  });
});

test("as of past date: says which date", async ({ open }) => {
  const card = await open("as-of-past-date");
  await expect(card.getByText("Answering as of January 10, 2026")).toBeVisible();
  await expectQuotes(card, recorded("halden-goods", "How many days do I have to return something?", "2026-01-10"));
});

test("as of future date: says which date, and ages follow it", async ({ open }) => {
  const card = await open("as-of-future-date");
  await expect(card.getByText("Answering as of March 1, 2027")).toBeVisible();
  await expect(card.getByText("Effective from April 10, 2026, 325 days old")).toBeVisible();
});

test("escalated no clause: the model's reason, with the AI label", async ({ open }) => {
  const card = await open("escalated-no-clause");
  await expectEscalated(card, "No clause settles this question", { modelWrote: true });
  const answer = recorded("halden-goods", "Do you price match other stores?");
  await expect(card.getByText(answer.question)).toBeVisible();
  await expect(card.getByText(answer.escalate_reason!)).toBeVisible();
});

test("escalated as of past date: says which date, like an answered card", async ({ open }) => {
  const card = await open("escalated-as-of-past-date");
  await expectEscalated(card, "No clause settles this question", { modelWrote: true, asOf: "Answering as of January 10, 2026" });
  await expect(card.getByText(/^Answering as of/)).toBeVisible();
});

test("escalated failed check: Canon's reason, with no AI label", async ({ open }) => {
  await expectEscalated(await open("escalated-failed-check"), "The answer failed its grounding check", { modelWrote: false });
});

test("escalated daily budget: Canon's reason, with no AI label", async ({ open }) => {
  await expectEscalated(await open("escalated-daily-budget"), "The daily budget is used up", { modelWrote: false });
});

test("escalated not in demo: Canon's reason, with no AI label", async ({ open }) => {
  await expectEscalated(await open("escalated-not-in-demo"), "This question isn't in the demo", { modelWrote: false });
});

test("copied: the story confirms it, and the real clipboard holds the handoff (happy path)", async ({ page, context, origin, open }) => {
  await expect((await open("copied")).getByRole("status").getByText(/^Copied/)).toBeVisible();
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  const card = await open("escalated-no-clause");
  await expect(card.getByRole("status")).toBeEmpty();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(card.getByRole("button", { name: "Copy for a human" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(card.getByRole("status").getByText(/^Copied/)).toBeVisible();
  const answer = recorded("halden-goods", "Do you price match other stores?");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`Question: ${answer.question}\nAs of: November 22, 2026\nReason: ${answer.escalate_reason}`);
});

test("copy blocked: the card says so and the text can be selected (error path)", async ({ open }) => {
  const card = await open("copy-blocked");
  await expect(card.getByRole("status").getByText(/^Copying is blocked here/)).toBeVisible();
  const selected = await card.evaluate((el) => {
    getSelection()!.selectAllChildren(el);
    return getSelection()!.toString();
  });
  const answer = recorded("halden-goods", "Do you price match other stores?");
  expect(selected).toContain(answer.question);
  expect(selected).toContain(answer.escalate_reason!);
});

test("copy blocked: so does a page with no clipboard at all", async ({ page, open }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  const card = await open("escalated-no-clause");
  await card.getByRole("button", { name: "Copy for a human" }).click();
  await expect(card.getByRole("status").getByText(/^Copying is blocked here/)).toBeVisible();
});

for (const [outcome, message] of [["copied", /^Copied/], ["blocked", /^Copying is blocked here/]] as const) {
  test(`${outcome}: a second press empties the live region before saying it again`, async ({ page, open }) => {
    await page.addInitScript((writes) => {
      const writeText = () => (writes ? Promise.resolve() : Promise.reject(new Error("blocked")));
      Object.defineProperty(navigator, "clipboard", { value: { writeText } });
    }, outcome === "copied");
    const card = await open("escalated-no-clause");
    const status = card.getByRole("status");
    const button = card.getByRole("button", { name: "Copy for a human" });

    // What this one region holds, frame by frame, each time it differs from the
    // frame before. A region that gets replaced would stop changing here.
    const seen = await status.evaluateHandle((el) => {
      const texts = [el.textContent ?? ""];
      const look = () => {
        if (el.textContent !== texts.at(-1)) texts.push(el.textContent ?? "");
        requestAnimationFrame(look);
      };
      look();
      return texts;
    });
    const frames = () => seen.evaluate((texts) => [...texts]);

    await button.click();
    await expect.poll(async () => (await frames()).length).toBe(2);
    await button.click();
    await expect.poll(frames).toEqual(["", expect.stringMatching(message), "", expect.stringMatching(message)]);
  });
}

test("hover: the AI label changes under the pointer", async ({ open }) => {
  const card = await open("hover");
  const background = () => aiLabel(card).evaluate((el) => getComputedStyle(el).backgroundColor);
  const before = await background();
  await aiLabel(card).hover();
  await expect.poll(background).not.toBe(before);
});

test("focus: the AI label takes the keyboard focus and shows it", async ({ open }) => {
  const card = await open("focus");
  await expect(aiLabel(card)).toBeFocused();
  expect(await aiLabel(card).evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe("none");
});
