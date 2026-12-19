/**
 * The demo's list when it fails to load, and how loading it ends is announced
 * (docs/specs/s4b-1c-demo-page.md), on the built Storybook. Run with
 * `npm run test:storybook`.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { test as base } from "./fixtures.ts";

const PHONE = { width: 375, height: 667 };
const WIDTHS = [PHONE.width, 768, 1280];
const TITLE = "The questions didn't load";
const WHY = {
  server: "Something went wrong on Canon's side.",
  connection: "The connection to Canon was lost.",
  notUnderstood: "Canon got a reply it didn't understand.",
  notChecked: "Canon couldn't confirm which recorded answers passed their checks, so it isn't showing any.",
  ended: "The demo has ended. Reload the page.",
  requests: "Too many requests came from your network in the last minute. Other people on it count too.",
};
const NONE = "There are no suggested questions to show for Halden Goods.";
const REASONS = {
  "server-error": WHY.server,
  "connection-lost": WHY.connection,
  "unexpected-reply": WHY.notUnderstood,
  "eval-run-unreadable": WHY.server,
  "eval-run-doesnt-match": WHY.notChecked,
  "signed-out": WHY.ended,
  "not-on-the-list": WHY.ended,
  "limit-reached": WHY.ended,
  "too-many-requests": WHY.requests,
} as const;
const STATES = [
  ...(Object.keys(REASONS) as (keyof typeof REASONS)[]),
  "too-many-requests-wait-over", "too-many-requests-counting-down", "hover", "focus", "loading-again",
  "loaded-again", "loaded-again-late", "loaded-again-and-empty", "loaded-again-and-failed-again",
  "loaded-again-and-ended", "reload-focus",
] as const;
type State = (typeof STATES)[number];
const ENDED: readonly State[] = ["signed-out", "not-on-the-list", "limit-reached"];

/** `open` shows a state and waits for its play function, which must not fail. */
const test = base.extend<{ open: (state: State) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    await use(async (state) => {
      await openStory(`ask-demo-list-error--${state}`);
      return page.getByRole("group", { name: "Suggested questions" });
    });
  },
});

const notification = (list: Locator) => list.locator(".cds--inline-notification");
const loadAgain = (list: Locator) => list.getByRole("button", { name: "Load questions again", exact: true });
const reload = (list: Locator) => list.getByRole("button", { name: "Reload page", exact: true });
const loadingAgain = (list: Locator) => list.getByRole("button", { name: "Loading questions again", exact: true });
/** What the button shows, without the unseen copy that holds its space. */
const label = (button: Locator) => button.locator("> span > span").first();
const questions = (list: Locator) => list.getByRole("listitem").getByRole("button");
async function box(part: Locator) {
  const { x, y, width, height } = (await part.boundingBox())!;
  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
}

async function expectFailed(list: Locator, why: string) {
  await expect(notification(list)).toBeVisible();
  await expect(notification(list)).toContainText(TITLE);
  await expect(notification(list)).toContainText(why);
  await expect(list.getByText("Loading suggested questions")).toHaveCount(0);
  await expect(list.getByRole("list")).toHaveCount(0);
}

type Heard = {
  text: string;
  /** Whether the region was there, empty, before the text arrived. If not, it may not be heard at all. */
  expected: boolean;
  /** Which change to the page it came with. Two at the same moment have no order. */
  moment: number;
};
type Watched = { __heard: Heard[]; __focused: string[] };

/** Records what a screen reader hears and what takes the focus. Call it before the page opens. */
async function watch(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Watched;
    w.__heard = [];
    w.__focused = [];
    const seen = new Map<Element, string>();
    let moment = 0;
    const look = () => {
      moment++;
      for (const region of document.querySelectorAll("[role=status], [role=alert], [aria-live]")) {
        if (region.getAttribute("aria-live") === "off" || region.closest("[aria-hidden=true]")) continue;
        const text = region.textContent ?? "";
        if (text !== "" && text !== seen.get(region)) w.__heard.push({ text, expected: seen.get(region) === "", moment });
        seen.set(region, text);
      }
    };
    new MutationObserver(look).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
    document.addEventListener("focusin", ({ target }) => w.__focused.push((target as Element).textContent ?? ""));
  });
}
const heard = (page: Page) => page.evaluate(() => (window as unknown as Watched).__heard);
const focused = (page: Page) => page.evaluate(() => (window as unknown as Watched).__focused);

test("no state scrolls sideways, asks for a sign-in or says a question was used, and each button is 44px", async ({ page, open }) => {
  test.setTimeout(STATES.length * 10_000);
  await page.setViewportSize(PHONE);
  for (const state of STATES) {
    const list = await open(state);
    await expect(notification(list)).toBeVisible();
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), state).toBeLessThanOrEqual(PHONE.width);
    for (const button of await list.getByRole("button").all()) {
      expect((await button.boundingBox())!.height, state).toBeGreaterThanOrEqual(44);
    }
    const text = await page.locator("#storybook-root").innerText();
    expect(text, state).not.toMatch(/sign(ed)?[ -](in|out)|\b(used|counted|limit|questions left|account)\b/i);
  }
});

test("demo list error: says why, and offers to load again, or to reload the page if the demo has ended (error path)", async ({ open }) => {
  for (const [state, why] of Object.entries(REASONS) as [keyof typeof REASONS, string][]) {
    const list = await open(state);
    await expectFailed(list, why);
    await expect(list.getByRole("button"), state).toHaveCount(1);
    await expect(ENDED.includes(state) ? reload(list) : loadAgain(list), state).toBeVisible();
  }
});

for (const state of ENDED) {
  test(`demo ended, ${state}: "Reload page" is enabled, shows no time, and reloads the page`, async ({ page, open }) => {
    const list = await open(state);
    await expect(reload(list)).toBeEnabled();
    await expect(label(reload(list))).toHaveText("Reload page");
    await page.evaluate(() => document.body.setAttribute("data-before", ""));
    await Promise.all([page.waitForEvent("load"), reload(list).press("Enter")]);
    await expect(reload(list)).toBeVisible();
    await expect(page.locator("body[data-before]")).toHaveCount(0);
  });
}

test("\"Reload page\" is the size, kind, hover and focus of the button it replaces", async ({ page, open }) => {
  const looks = async (button: Locator) => {
    const look = () => button.evaluate((el) => {
      const { backgroundColor, color, boxShadow, outline, borderColor, height } = getComputedStyle(el);
      return { className: el.className, backgroundColor, color, boxShadow, outline, borderColor, height };
    });
    // Carbon fades between these, so each is read once it has settled.
    const settled = async () => {
      await button.evaluate((el) => Promise.all(el.getAnimations().map((each) => each.finished)));
      return look();
    };
    await page.mouse.move(0, 0);
    const still = await settled();
    await button.hover();
    const hovered = await settled();
    await page.mouse.move(0, 0);
    await page.keyboard.press("Tab");
    await expect(button).toBeFocused();
    return { still, hovered, focused: await settled() };
  };
  const replaced = await looks(loadAgain(await open("server-error")));
  expect(replaced.hovered).not.toEqual(replaced.still);
  expect(replaced.focused).not.toEqual(replaced.still);
  expect(await looks(reload(await open("signed-out")))).toEqual(replaced);
});

test("loaded again and the demo has ended: the focus stays on the button, now \"Reload page\" (F26)", async ({ page, open }) => {
  const list = await open("loaded-again-and-ended");
  await loadAgain(list).focus();
  await page.keyboard.press("Enter");
  await expectFailed(list, WHY.ended);
  await expect(reload(list)).toBeFocused();
  await expect(loadAgain(list)).toHaveCount(0);
});

test("loaded again by keyboard: the questions are there, and the list has the focus the button had (F26)", async ({ page, open }) => {
  const list = await open("loaded-again");
  await page.keyboard.press("Tab");
  await expect(loadAgain(list)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(questions(list)).toHaveCount(6);
  await expect(notification(list)).toHaveCount(0);
  await expect(list).toBeFocused();
  expect(await list.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
  await page.keyboard.press("Tab");
  await expect(questions(list).first()).toBeFocused();
});

test("loaded again low on the page: the list takes the focus without scrolling", async ({ page, open }) => {
  await page.setViewportSize(PHONE);
  const list = await open("loaded-again");
  await page.evaluate(() => document.body.insertAdjacentHTML("afterbegin", "<div style='height: 400px'></div>"));
  await loadAgain(list).focus();
  const before = await page.evaluate(() => window.scrollY);
  await page.keyboard.press("Enter");
  await expect(list).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

test("loaded again, and there are none: says so, and the list has the focus", async ({ page, open }) => {
  const list = await open("loaded-again-and-empty");
  await loadAgain(list).focus();
  await page.keyboard.press("Enter");
  await expect(list.getByRole("paragraph")).toHaveText(NONE);
  await expect(list).toBeFocused();
});

test("loaded again with the mouse, then a blank part of the page clicked: the list doesn't take the focus", async ({ page, open }) => {
  const list = await open("loaded-again-late");
  const onTheBody = () => page.evaluate(() => document.activeElement === document.body);
  await loadAgain(list).click();
  await expect(loadingAgain(list)).toBeFocused();
  await page.mouse.click(10, page.viewportSize()!.height - 10);
  expect(await onTheBody()).toBe(true);
  await expect(questions(list)).toHaveCount(6);
  expect(await onTheBody()).toBe(true);
});

test("loaded again with the focus elsewhere: the list doesn't take it", async ({ page, open }) => {
  const list = await open("loaded-again");
  await page.evaluate(() => document.body.insertAdjacentHTML("beforeend", "<button>Elsewhere</button>"));
  const elsewhere = page.getByRole("button", { name: "Elsewhere" });
  await elsewhere.focus();
  await loadAgain(list).evaluate((el: HTMLElement) => el.click());
  await expect(questions(list)).toHaveCount(6);
  await expect(elsewhere).toBeFocused();
});

test("loaded again and failed again: the button keeps the focus", async ({ page, open }) => {
  const list = await open("loaded-again-and-failed-again");
  await expectFailed(list, WHY.server);
  await loadAgain(list).focus();
  await page.keyboard.press("Enter");
  await expectFailed(list, WHY.server);
  await expect(loadAgain(list)).toBeFocused();
  await page.keyboard.press("Enter");
  await expectFailed(list, WHY.connection);
  await expect(loadAgain(list)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(questions(list)).toHaveCount(6);
});

test("disabled: while they load again the failure stays, and the button keeps the focus with a ring", async ({ page, open }) => {
  const list = await open("loading-again");
  await expectFailed(list, WHY.server);
  await expect(loadingAgain(list)).toBeDisabled();
  await expect(loadingAgain(list)).toBeFocused();
  expect(await loadingAgain(list).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
  await page.keyboard.press("Enter");
  await expect(loadingAgain(list)).toBeFocused();
});

test("too many requests: the button is disabled, shows the time left and loads nothing", async ({ page, open }) => {
  const list = await open("too-many-requests");
  await expect(loadAgain(list)).toBeDisabled();
  await expect(label(loadAgain(list))).toHaveText("Load questions again in 42 seconds");
  await loadAgain(list).click({ force: true });
  await loadAgain(list).focus();
  await page.keyboard.press("Enter");
  await expectFailed(list, WHY.requests);
  await expect(loadingAgain(list)).toHaveCount(0);
});

test("too many requests wait over: the button is enabled, shows no time, and loads the questions", async ({ open }) => {
  const list = await open("too-many-requests-wait-over");
  await expect(loadAgain(list)).toBeEnabled();
  await expect(label(loadAgain(list))).toHaveText("Load questions again");
  await loadAgain(list).click();
  await expect(questions(list)).toHaveCount(6);
});

const START = new Date("2026-11-22T12:00:00Z");

test("too many requests with no wait given: 60 seconds, then enables itself, and the focus stays", async ({ page, open }) => {
  await page.clock.install({ time: START });
  await watch(page);
  const list = await open("too-many-requests-counting-down");
  const button = loadAgain(list);
  await button.focus();
  await expect(list.getByText("You can load questions again in 60 seconds.")).toHaveCount(1);
  await page.clock.pauseAt(new Date(START.getTime() + 20_000));
  const left = async () => Number((await label(button).textContent())!.match(/\d+/)![0]);
  const before = await left();
  const size = await box(button);
  await page.clock.runFor(1_000);
  await expect.poll(left).toBe(before - 1);
  await page.clock.runFor((before - 2) * 1_000);
  await expect(label(button)).toHaveText("Load questions again in 1 second");
  await expect(button).toBeDisabled();
  await page.clock.runFor(1_500);
  await expect(button).toBeEnabled();
  expect(await box(button)).toEqual(size);
  await expect(button).toBeFocused();
  await page.clock.runFor(4_000);
  const all = await heard(page);
  const momentOf = (text: string) => all.find((each) => each.text === text)!.moment;
  expect(momentOf(`${TITLE}. ${WHY.requests}`)).toBeLessThan(momentOf("You can load questions again in 60 seconds."));
  // The wait's start and end, and nothing in between.
  expect(all.map(({ text }) => text).filter((text) => text.startsWith("You can"))).toEqual([
    "You can load questions again in 60 seconds.",
    "You can load questions again now.",
  ]);
});

for (const width of WIDTHS) {
  test(`nothing moves at ${width}px when the button is pressed`, async ({ page, open }) => {
    await page.setViewportSize({ width, height: 800 });
    const before = await open("server-error");
    const boxes = [await box(notification(before)), await box(loadAgain(before))];
    const pressed = await open("loading-again");
    expect([await box(notification(pressed)), await box(loadingAgain(pressed))]).toEqual(boxes);
  });
}

test("hover: the button changes under the pointer", async ({ open }) => {
  const button = loadAgain(await open("hover"));
  const background = () => button.evaluate((el) => getComputedStyle(el).backgroundColor);
  const before = await background();
  await button.hover();
  await expect.poll(background).not.toBe(before);
});

test("focus: the button takes the keyboard focus and shows it", async ({ open }) => {
  const button = loadAgain(await open("focus"));
  await expect(button).toBeFocused();
  expect(await button.evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe("none");
});

const HERE = "The suggested questions are here.";

/** How loading ended, as heard. The start, and what the button says, aren't it. */
async function endings(page: Page) {
  const ended = (await heard(page)).filter(({ text }) => !/^(Loading|loading|Load|You can)/.test(text));
  return ended.map(({ text, expected }) => ({ text, expected }));
}
/** Longer than a message is kept for. */
const untilCleared = (page: Page) => page.waitForTimeout(3_600);

test.describe("how loading ends is announced once, in a region that was there before, and doesn't move the focus", () => {
  const ENDINGS = {
    "ask-demo-list--first-six": HERE,
    "ask-demo-list--isolation-check": HERE,
    "ask-demo-list--empty": NONE,
    ...Object.fromEntries(Object.entries(REASONS).map(([state, why]) => [`ask-demo-list-error--${state}`, `${TITLE}. ${why}`])),
  };
  for (const [story, text] of Object.entries(ENDINGS)) {
    test(story, async ({ page, openStory }) => {
      await watch(page);
      await openStory(story);
      await expect.poll(() => endings(page)).toEqual([{ text, expected: true }]);
      await untilCleared(page);
      expect(await endings(page)).toEqual([{ text, expected: true }]);
      // Cleared, so it isn't read when it's out of date (F37).
      await expect(page.getByRole("group", { name: "Suggested questions" }).getByRole("status").first()).toBeEmpty();
      expect(await focused(page)).toEqual([]);
    });
  }

  test("loading never ends: nothing but the start is announced", async ({ page, openStory }) => {
    await watch(page);
    await openStory("ask-demo-list--loading");
    await page.waitForTimeout(500);
    expect(await endings(page)).toEqual([]);
  });

  test("the same failure again, at once, while the first announcement is still there: announced again", async ({ page, open }) => {
    await watch(page);
    const list = await open("loaded-again-and-failed-again");
    const failed = { text: `${TITLE}. ${WHY.server}`, expected: true };
    await expect.poll(() => endings(page)).toEqual([failed]);
    await expect(list.getByRole("status").first()).toHaveText(failed.text);
    await loadAgain(list).click();
    await expect.poll(() => endings(page)).toEqual([failed, failed]);
    await untilCleared(page);
    expect(await endings(page)).toEqual([failed, failed]);
  });

  test("the same failure twice is announced twice, and the questions once", async ({ page, open }) => {
    await watch(page);
    const list = await open("loaded-again-and-failed-again");
    const expected = [];
    for (const text of [WHY.server, WHY.server, WHY.connection].map((why) => `${TITLE}. ${why}`)) {
      expected.push({ text, expected: true });
      await expect.poll(() => endings(page)).toEqual(expected);
      await untilCleared(page);
      await loadAgain(list).click();
    }
    expected.push({ text: HERE, expected: true });
    await expect.poll(() => endings(page)).toEqual(expected);
    await untilCleared(page);
    expect(await endings(page)).toEqual(expected);
  });
});
