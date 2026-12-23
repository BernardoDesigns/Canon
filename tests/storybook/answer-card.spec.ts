/**
 * Every state of the answer card (docs/specs/s4a-answer-card.md), on the built
 * Storybook. Run with `npm run test:storybook`.
 */
import { expect, type Locator } from "@playwright/test";
import { recordedAnswer } from "../../stories/recordedOn.ts";
import { fixtures } from "../../lib/kb/fixtures/index.ts";
import type { Answer } from "../../lib/kb/types.ts";
import { openSources, sourcesLine, test as base } from "./fixtures.ts";

const STATES = [
  "answered", "answered-multiple-citations", "answered-sources-disagree", "answered-another-source-disagrees", "answered-several-conflicts",
  "answered-settled", "answered-settled-links", "answered-settled-twice",
  "answered-conflict-title-with-no-colon", "answered-mixed-quotes", "answered-medium-confidence", "answered-old-policy", "answered-mock",
  "explainability-open", "as-of-past-date", "as-of-future-date", "escalated-no-clause", "escalated-failed-check", "escalated-daily-budget",
  "escalated-not-in-demo", "escalated-as-of-past-date", "copied", "copy-blocked", "hover", "focus",
] as const;
type State = (typeof STATES)[number];

const PHONE = { width: 375, height: 667 };
const AI_TILE = ".cds--tile--decorator";

/** `arrive` shows a state as it first comes and waits for its play function, which must not fail. `open` also opens the sources, when it has any. */
const test = base.extend<{ arrive: (state: State) => Promise<Locator>; open: (state: State) => Promise<Locator> }>({
  arrive: async ({ page, openStory }, use) => {
    await use(async (state) => {
      await openStory(`answer-answer-card--${state}`);
      return page.getByRole("article");
    });
  },
  open: async ({ arrive }, use) => {
    await use(async (state) => {
      const card = await arrive(state);
      if (await sourcesLine(card).count()) await openSources(card);
      return card;
    });
  },
});

const recorded = (tenant: string, question: string, asOf?: string): Answer => recordedAnswer(tenant, question, "2026-11-22", asOf);

const aiLabel = (card: Locator) => card.getByRole("button", { name: "AI How this was made" });
const quotes = (card: Locator) => card.getByRole("list", { name: "Quotes" }).getByRole("listitem");
const popover = (card: Locator) => card.locator(".cds--ai-label-content");

/** The quotes on the card are exactly the answer's, in order. */
async function expectQuotes(card: Locator, answer: Answer) {
  expect(await card.locator("blockquote").allTextContents()).toEqual(answer.citations.map((c) => c.quote));
  for (const [i, c] of answer.citations.entries()) {
    const quote = quotes(card).nth(i);
    await expect(quote.getByText(`${i + 1}. Quoted from source`)).toBeVisible();
    await expect(quote.getByText(c.source, { exact: true })).toBeVisible();
  }
}

/** Anything an escalated card must and must not show. `asOf` is the as-of label's text, or null on a "today" card. */
async function expectEscalated(card: Locator, title: string, { modelWrote, asOf = null }: { modelWrote: boolean; asOf?: string | null }) {
  await expect(card.getByRole("heading")).toHaveText(title);
  await expect(card.getByText(/^As of (?!today)/)).toHaveText(asOf === null ? [] : [asOf]);
  await expect(card.getByText("Reason", { exact: true })).toBeVisible();
  await expect(card.getByRole("button", { name: "Copy for a person" })).toBeVisible();
  await expect(card.locator("blockquote")).toHaveCount(0);
  await expect(card.getByText(/confidence$/)).toHaveCount(0);
  await expect(sourcesLine(card)).toHaveCount(0);
  await expect(card.getByText("Answer", { exact: true })).toHaveCount(0);
  await expect(card.locator(AI_TILE)).toHaveCount(modelWrote ? 1 : 0);
  await expect(aiLabel(card)).toHaveCount(modelWrote ? 1 : 0);
}

test("no state scrolls sideways on a phone, and every control is at least 44px", async ({ page, arrive, open }) => {
  test.setTimeout(STATES.length * 10_000);
  await page.setViewportSize(PHONE);
  for (const state of STATES) {
    // The open explanation covers the line that opens the sources.
    const card = await (state === "explainability-open" ? arrive : open)(state);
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
  await expect(card.getByText("Last updated April 10, 2026, 226 days old")).toBeVisible();
  for (const absent of [/confidence$/, /disagree/, "Conflicting", /^As of (?!today)/, /^Old policy/]) await expect(card.getByText(absent)).toHaveCount(0);
  await expect(card.getByRole("link")).toHaveCount(0);
});

test("answered, settled by a person: two boxes, their words, and both documents named under them", async ({ open }) => {
  const card = await open("answered-settled-links");
  await expect(card.locator(".cds--inline-notification, .cds--actionable-notification")).toHaveCount(0);
  await expect(sourcesLine(card)).toHaveText("Settled by a person, two documents still disagree");
  await expect(card.getByText(/^Conflicting/)).toHaveCount(0);
  await expect(card.locator("blockquote")).toHaveText(["Refunds take 10 business days from the day we receive your return."]);
  await expect(quotes(card).getByText("1. Answered by a person")).toBeVisible();
  await expect(quotes(card).getByText("Two documents still disagree")).toBeVisible();
  await expect(quotes(card).getByText("Refund timing: 10 business days vs 5 days")).toBeVisible();
  for (const [name, page] of [["Refund timing (Terms of Service)", "refund-timing-terms@v1"], ["Refund timing (shipping page)", "refund-timing-shipping@v1"]] as const)
    await expect(card.getByRole("link", { name, exact: true })).toHaveAttribute("href", new RegExp(`/clauses/${encodeURIComponent(page)}$`));
  // Without a page to open, the names stay and the links go.
  const plain = await open("answered-settled");
  await expect(plain.getByRole("link")).toHaveCount(0);
  await expect(plain.getByText("Refund timing (Terms of Service)", { exact: true })).toBeVisible();
  await expect(quotes(await open("answered-settled-twice")).getByText(/documents still disagree$/)).toHaveText(["Two documents still disagree", "3 documents still disagree"]);
});

test("answered multiple citations: every quote, in the engine's order", async ({ open }) => {
  await expectQuotes(await open("answered-multiple-citations"), recorded("halden-goods", "What's the warranty on a dining table?"));
});

test("answered sources disagree: question, answer, the line, quotes, with both quotes marked the same", async ({ open }) => {
  const answer = recorded("halden-goods", "How long does it take to get my refund after you receive my return?");
  const card = await open("answered-sources-disagree");
  const line = sourcesLine(card);
  await expect(line).toHaveText("2 sources, they disagree");
  await expectQuotes(card, answer);
  const parts = [card.getByRole("heading"), card.getByText(answer.answer!), line, card.getByRole("list", { name: "Quotes" })];
  const tops = await Promise.all(parts.map(async (p) => (await p.boundingBox())!.y));
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  const looks = [];
  for (const quote of await quotes(card).all()) {
    await expect(quote.getByText("Conflicting: Refund timing", { exact: true })).toBeVisible();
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

test("answered another source disagrees: the line says so, and the one cited side names its conflict", async ({ open }) => {
  const card = await open("answered-another-source-disagrees");
  await expect(sourcesLine(card)).toHaveText("1 source, another source disagrees");
  await expect(card.getByText("Refund timing: 10 business days vs 5 days")).toBeVisible();
  await expect(quotes(card)).toHaveCount(1);
  await expect(quotes(card).getByText("Conflicting: Refund timing", { exact: true })).toBeVisible();
});

test("answered several conflicts: both full titles, and each quote names its conflicts", async ({ open }) => {
  const card = await open("answered-several-conflicts");
  await expect(sourcesLine(card)).toHaveText(/, they disagree$/);
  await expect(card.getByText("Refund timing: 10 business days vs 5 days")).toBeVisible();
  await expect(card.getByText("Return window: refund vs exchange")).toBeVisible();
  const tags = ["Conflicting: Refund timing, Return window", "Conflicting: Return window", "Conflicting: Refund timing"];
  for (const [i, tag] of tags.entries()) await expect(quotes(card).nth(i).getByText(tag, { exact: true }), `quote ${i + 1}`).toBeVisible();
});

for (const width of [PHONE.width, 768, 1280]) {
  test(`answered conflict title with no colon: at ${width}px the tag carries the whole title, uncut`, async ({ open, page }) => {
    await page.setViewportSize({ width, height: 800 });
    const card = await open("answered-conflict-title-with-no-colon");
    const title = "Refund timing differs between the terms and the shipping page";
    await expect(card.getByText(title, { exact: true })).toBeVisible();
    for (const tag of await quotes(card).locator(".cds--tag").all()) {
      await expect(tag).toHaveText(`Conflicting: ${title}`);
      const label = tag.locator(".cds--tag__label");
      expect(await label.evaluate((el) => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth)).toBe(true);
    }
  });
}

test("answered mixed quotes: only the quotes in the conflict say so", async ({ open }) => {
  const card = await open("answered-mixed-quotes");
  await expect(sourcesLine(card)).toHaveText(/, some disagree$/);
  const refund = recorded("halden-goods", "How long does it take to get my refund after you receive my return?");
  const [terms, shipping] = refund.citations;
  const [other] = recorded("halden-goods", "How many days do I have to return something?").citations;
  await expectQuotes(card, { ...refund, citations: [terms!, other!, shipping!] });
  for (const [i, conflicting] of [true, false, true].entries()) {
    await expect(quotes(card).nth(i).getByText(/^Conflicting/), `quote ${i + 1}`).toHaveCount(conflicting ? 1 : 0);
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
  await expect(card.locator(".cds--icon-indicator")).toHaveText(Array(2).fill("Old policy: last updated June 1, 2025, 539 days old"));
  await expect(card.locator(".cds--icon-indicator svg")).toHaveCount(2);
  await expect(card.getByText("Last updated March 1, 2026, 266 days old")).toHaveCount(2);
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
        // The exact place is the alignment check's (icon-label-alignment.spec.ts): the ink, not the box. This only says which line.
        const middle = (icon.top + icon.bottom) / 2;
        return { lines: lines.length, onFirst: middle >= lines[0]!.top && middle <= lines[0]!.bottom };
      });
      expect(at.lines, "the label should wrap here, or this checks nothing").toBeGreaterThan(1);
      expect(at.onFirst, "the icon's middle is inside the first line").toBe(true);
    }
  });
}

test("answered mock: the popover says no model was called", async ({ open }) => {
  const card = await open("answered-mock");
  await aiLabel(card).click();
  await expect(popover(card).getByText("Mock answer, no model was called")).toBeVisible();
  await expect(popover(card)).not.toContainText("claude");
});

test("explainability open: every fact, inside a phone's screen", async ({ page, arrive }) => {
  await page.setViewportSize(PHONE);
  const card = await arrive("explainability-open");
  for (const fact of ["claude-sonnet-5-5", "Passed, 1 attempt", "High", "November 22, 2026", "1,754 in, 448 out", "$0.0084"]) await expect(popover(card).getByText(fact, { exact: true })).toBeVisible();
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
  await expect(card.getByText("As of January 10, 2026")).toBeVisible();
  await expectQuotes(card, recorded("halden-goods", "How many days do I have to return something?", "2026-01-10"));
});

test("as of future date: says which date, and ages follow it", async ({ open }) => {
  const card = await open("as-of-future-date");
  await expect(card.getByText("As of March 1, 2027")).toBeVisible();
  await expect(card.getByText("Last updated April 10, 2026, 325 days old")).toBeVisible();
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
  await expectEscalated(card, "No clause settles this question", { modelWrote: true, asOf: "As of January 10, 2026" });
  await expect(card.getByText(/^As of (?!today)/)).toBeVisible();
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
  await expect(card.getByRole("button", { name: "Copy for a person" })).toBeFocused();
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
  await card.getByRole("button", { name: "Copy for a person" }).click();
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
    const button = card.getByRole("button", { name: "Copy for a person" });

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

for (const [slowPress, newest, message] of [
  ["blocked", "copied", /^Copied/],
  ["copied", "blocked", /^Copying is blocked here/],
] as const) {
  test(`two presses, the first settles last: its "${slowPress}" never replaces the newer "${newest}" (F32)`, async ({ page, open }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __writes: Record<"copied" | "blocked", () => void>[] };
      w.__writes = [];
      const writeText = () =>
        new Promise<void>((copied, blocked) => {
          w.__writes.push({ copied, blocked: () => blocked(new Error("blocked")) });
        });
      Object.defineProperty(navigator, "clipboard", { value: { writeText } });
    });
    const card = await open("escalated-no-clause");
    const button = card.getByRole("button", { name: "Copy for a person" });
    const settle = (press: number, as: "copied" | "blocked") =>
      page.evaluate(
        ([i, how]) => (window as unknown as { __writes: Record<string, () => void>[] }).__writes[i]![how]!(),
        [press, as] as const,
      );
    await button.click();
    await button.click();
    expect(await page.evaluate(() => (window as unknown as { __writes: unknown[] }).__writes.length)).toBe(2);
    await settle(1, newest);
    await expect(card.getByRole("status")).toHaveText(message);
    await settle(0, slowPress);
    // Well past the pause before a message is shown.
    await page.waitForTimeout(400);
    await expect(card.getByRole("status")).toHaveText(message);
  });

  test(`"${slowPress}" settling right before a newer press doesn't show on top of it (F32)`, async ({ page, open }) => {
    await page.addInitScript((first) => {
      let press = 0;
      const writeText = () => {
        press += 1;
        if (press > 1) return new Promise<void>(() => {});
        return first === "copied" ? Promise.resolve() : Promise.reject(new Error("blocked"));
      };
      Object.defineProperty(navigator, "clipboard", { value: { writeText } });
    }, slowPress);
    const card = await open("escalated-no-clause");
    // Both presses in one task: the first settles, then waits its turn to be shown while the second is pending.
    await card.getByRole("button", { name: "Copy for a person" }).evaluate((el: HTMLElement) => {
      el.click();
      el.click();
    });
    await page.waitForTimeout(400);
    await expect(card.getByRole("status")).toBeEmpty();
  });
}

for (const width of [PHONE.width, 768, 1280]) {
  test(`the copy message's height is held at ${width}px: nothing below it moves on any press`, async ({ page, open }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.addInitScript(() => {
      let press = 0;
      const writeText = () => (++press % 2 ? Promise.resolve() : Promise.reject(new Error("blocked")));
      Object.defineProperty(navigator, "clipboard", { value: { writeText } });
    });
    const card = await open("escalated-no-clause");
    const height = async () => (await card.boundingBox())!.height;
    const before = await height();
    const status = card.getByRole("status");
    for (const message of [/^Copied/, /^Copying is blocked here/, /^Copied/]) {
      await card.getByRole("button", { name: "Copy for a person" }).click();
      expect(await height()).toBe(before);
      await expect(status).toHaveText(message);
      expect(await height()).toBe(before);
    }
  });

  test(`at ${width}px an escalated card has one action, at its start edge, with its message right under it`, async ({ page, open }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const state of ["copied", "copy-blocked"] as const) {
      const card = await open(state);
      await expect(card.locator("button.cds--btn")).toHaveText(["Copy for a person"]);
      const [edge, button, message] = await Promise.all(
        [card, card.locator("button.cds--btn"), card.getByRole("status")].map(async (part) => (await part.boundingBox())!),
      );
      expect([button!.x, message!.x], state).toEqual([edge!.x, edge!.x]);
      expect(message!.y - (button!.y + button!.height), state).toBe(12);
    }
  });
}

test("hover: the AI label changes under the pointer", async ({ open }) => {
  const card = await open("hover");
  const background = () => aiLabel(card).evaluate((el) => getComputedStyle(el).backgroundColor);
  const before = await background();
  await aiLabel(card).hover();
  await expect.poll(background).not.toBe(before);
});

test("focus: the AI label takes the keyboard focus and shows it", async ({ arrive }) => {
  const card = await arrive("focus");
  await expect(aiLabel(card)).toBeFocused();
  expect(await aiLabel(card).evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe("none");
});

test.describe("the sources", () => {
  // Promise: a shaky answer never looks solid. What is wrong is said while the sources are closed.
  test("are closed at first, and the line says how many there are and whether they agree", async ({ arrive }) => {
    const says = {
      "answered": "1 source", "answered-sources-disagree": "2 sources, they disagree", "answered-another-source-disagrees": "1 source, another source disagrees",
      "answered-settled": "Settled by a person, two documents still disagree", "answered-settled-twice": "Settled by a person, documents still disagree",
    } as const;
    for (const [state, words] of Object.entries(says)) {
      const card = await arrive(state as State);
      await expect(sourcesLine(card), state).toHaveText(words);
      await expect(sourcesLine(card), state).toHaveAttribute("aria-expanded", "false");
      await expect(card.locator("blockquote").first(), state).toBeHidden();
      await expect(card.getByRole("list", { name: "Quotes" }), state).toHaveCount(0);
    }
  });

  test("open and close from the keyboard, and the focus stays on the line", async ({ page, arrive }) => {
    const card = await arrive("answered-sources-disagree");
    await sourcesLine(card).focus();
    await page.keyboard.press("Enter");
    await expect(sourcesLine(card)).toHaveAttribute("aria-expanded", "true");
    await expect(card.locator("blockquote")).toHaveCount(2);
    await expect(card.locator("blockquote").last()).toBeVisible();
    await page.keyboard.press("Space");
    await expect(card.locator("blockquote").first()).toBeHidden();
    await expect(sourcesLine(card)).toBeFocused();
  });

  test("grow the card evenly over 400ms, and a press halfway turns it back from where it is", async ({ arrive }) => {
    const card = await arrive("answered-sources-disagree");
    const seen = await sourcesLine(card).evaluate(async (line) => {
      const fold = line.nextElementSibling as HTMLElement;
      const frame = () => new Promise(requestAnimationFrame);
      const at = (ms: number) => { fold.getAnimations().forEach((motion) => (motion.pause(), (motion.currentTime = ms))); return fold.offsetHeight; };
      (line as HTMLElement).click();
      await frame();
      const length = fold.getAnimations()[0]!.effect!.getComputedTiming().duration;
      const heights = [at(0), at(200), at(399)];
      const half = at(200);
      (line as HTMLElement).click();
      await frame();
      return { length, heights, full: fold.scrollHeight, half, back: at(0) };
    });
    expect(seen.length).toBe(400);
    expect(seen.heights[0]).toBe(0);
    expect(seen.heights[1]).toBeGreaterThan(seen.full * 0.3);
    expect(seen.heights[2]).toBeGreaterThan(seen.full * 0.97);
    expect(Math.abs(seen.back - seen.half)).toBeLessThanOrEqual(1);
  });

  test("open at once when someone asks for less motion", async ({ page, arrive }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const card = await arrive("answered-sources-disagree");
    const lengths = await sourcesLine(card).evaluate(async (line) => {
      (line as HTMLElement).click();
      await new Promise(requestAnimationFrame);
      return line.parentElement!.getAnimations({ subtree: true }).map((motion) => motion.effect!.getComputedTiming().endTime);
    });
    expect(lengths.every((ms) => ms === 0)).toBe(true);
    await expect(card.locator("blockquote").first()).toBeVisible();
  });
});
