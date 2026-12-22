/**
 * The daily limit, whether a failed attempt used a question, and "Reload page"
 * (docs/specs/s4b-2b-limits-and-failures.md), on the built Storybook. Run with `npm run test:storybook`.
 * The stories stop the clock at noon UTC on November 22, 2026, so midnight UTC is 7:00 PM in New York.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { test as base } from "./fixtures.ts";

const RETURNS = "How many days do I have to return something?";
const TITLE = "You've asked today's 25 questions.";
const REST = /You can ask again (tomorrow )?at \d{1,2}:\d{2} [AP]M your time \(midnight UTC\)\. Your question stays here until then\./;
const PHONE = { width: 375, height: 667 };

const test = base.extend<{ open: (state: string) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    await use(async (state) => {
      await openStory(`ask-live-page--${state}`);
      return page.locator("#storybook-root");
    });
  },
});

const question = (root: Locator) => root.getByRole("textbox", { name: "Your question" });
const ask = (root: Locator) => root.getByRole("button", { name: "Ask", exact: true });
const copy = (root: Locator) => root.getByRole("button", { name: "Copy for a person" });
const result = (root: Locator) => root.getByRole("group", { name: /^(Answer to|Result)/ });
/** The failure's own alert. Carbon's text area keeps an empty one of its own. */
const alerts = (root: Locator) => root.getByRole("alert").filter({ hasText: /\S/ });

/** Records what is copied. Set before the page opens. */
async function recordCopies(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { copied: string[] };
    w.copied = [];
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text: string) => w.copied.push(text) } });
  });
}
const copied = (page: Page) => page.evaluate(() => (window as unknown as { copied: string[] }).copied.at(-1));

test.describe("the daily limit", () => {
  test("shows no card, and says it above a disabled Ask that can still be reached, with Copy for a person beside it", async ({ open, page }) => {
    const root = await open("daily-limit-reached");
    await expect(root.locator("article")).toHaveCount(0);
    await expect(result(root)).toHaveCount(0);
    await expect(alerts(root)).toHaveCount(1);
    await expect(alerts(root)).toContainText(TITLE);
    await expect(alerts(root)).toContainText(REST);
    await expect(ask(root)).toHaveAttribute("aria-disabled", "true");
    await expect(ask(root)).not.toHaveAttribute("disabled");
    // The message is Ask's description.
    await expect(ask(root)).toHaveAccessibleDescription(new RegExp(`${TITLE.replace(/'/g, ".")}.*${REST.source}`));
    // Above the button, and the copy button in its row.
    const [message, button, other] = [await alerts(root).boundingBox(), await ask(root).boundingBox(), await copy(root).boundingBox()];
    expect(message!.y + message!.height).toBeLessThanOrEqual(button!.y);
    expect(Math.abs(other!.y - button!.y)).toBeLessThan(2);
    // By keyboard alone: Ask, then Copy for a person.
    await ask(root).focus();
    await page.keyboard.press("Enter");
    await expect(ask(root)).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(copy(root)).toBeFocused();
  });

  test("keeps the question in the box and sends nothing more when Ask is pressed", async ({ open }) => {
    const root = await open("daily-limit-reached");
    await expect(question(root)).toHaveValue(RETURNS);
    // Not `click`: Playwright waits for a control that says it is disabled to be enabled.
    await ask(root).press("Enter");
    await ask(root).click({ force: true });
    await expect(question(root)).toHaveValue(RETURNS);
    await expect(ask(root)).toBeFocused();
    await expect(alerts(root)).toHaveCount(1);
    await expect(result(root)).toHaveCount(0);
  });

  test("Copy for a person copies the question, its date and the same sentence the page shows", async ({ open, page }) => {
    await recordCopies(page);
    const root = await open("daily-limit-reached");
    await copy(root).click();
    const text = (await copied(page))!;
    expect(text).toContain(`Question: ${RETURNS}`);
    expect(text).toContain("As of: November 22, 2026");
    expect(text).toContain(`What happened: ${TITLE} You can ask again`);
    const shown = (await alerts(root).innerText()).replace(/\s+/g, " ");
    expect(text.split("What happened: ")[1]).toBe(shown);
  });

  test("Ask again that comes back over the limit moves the keyboard's place from the card that goes to Ask", async ({ open, page }) => {
    const root = await open("lost-then-daily-limit");
    await expect(result(root)).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(root.getByRole("button", { name: "Ask again" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(root.locator("article")).toHaveCount(0);
    await expect(alerts(root)).toContainText(TITLE);
    await expect(ask(root)).toBeFocused();
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(false);
    // Said once, after the focus has settled, and Tab goes on to Copy for a person.
    await expect(alerts(root)).toHaveCount(1);
    await page.keyboard.press("Tab");
    await expect(copy(root)).toBeFocused();
  });

  test("when the limit lifts with the focus on Copy for a person, which goes, the focus moves to Ask", async ({ open, page }) => {
    const root = await open("daily-limit-reached");
    await copy(root).focus();
    await page.evaluate(() => {
      Date.now = () => Date.parse("2026-11-23T00:00:00Z");
    });
    await expect(copy(root)).toHaveCount(0);
    await expect(ask(root)).toBeFocused();
    await expect(root.getByRole("status").filter({ hasText: "You can ask again now." })).toHaveCount(1);
  });

  for (const [where, find] of [
    ["the question box", (root: Locator) => question(root)],
    ["the date", (root: Locator) => root.getByLabel("Date")],
    ["Ask", (root: Locator) => ask(root)],
  ] as const) {
    test(`when the limit lifts with the focus on ${where}, it stays there`, async ({ open, page }) => {
      const root = await open("daily-limit-reached");
      await find(root).focus();
      await page.evaluate(() => {
        Date.now = () => Date.parse("2026-11-23T00:00:00Z");
      });
      await expect(copy(root)).toHaveCount(0);
      await expect(find(root)).toBeFocused();
    });
  }

  test("during Ask again, a focus moved to the question box stays there when the reply comes back over the limit", async ({ open, page }) => {
    const root = await open("lost-then-daily-limit-held");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(root.getByRole("button", { name: /^Asking again/ })).toBeVisible();
    await question(root).focus();
    await page.evaluate(() => (window as unknown as { releaseHeldReply: () => void }).releaseHeldReply());
    await expect(alerts(root)).toContainText(TITLE);
    await expect(root.locator("article")).toHaveCount(0);
    await expect(question(root)).toBeFocused();
  });

  test("with the box emptied, Copy for a person still has the question that was sent", async ({ open, page }) => {
    await recordCopies(page);
    const root = await open("daily-limit-reached");
    await question(root).fill("");
    await copy(root).click();
    expect(await copied(page)).toContain(`Question: ${RETURNS}`);
  });

  test("at midnight UTC the message goes, Ask enables itself, and the question stays unsent", async ({ open, page }) => {
    // The clock is moved from here and not from the story's play function: Storybook runs a play function inside
    // React's test mode, where an effect that follows a change made by the clock never runs, so nothing would be announced.
    const root = await open("daily-limit-reached");
    await expect(root.getByText(TITLE)).toBeVisible();
    await page.evaluate(() => {
      Date.now = () => Date.parse("2026-11-23T00:00:00Z");
    });
    await expect(root.getByText(TITLE)).toHaveCount(0);
    await expect(ask(root)).toHaveAttribute("aria-disabled", "false");
    await expect(ask(root)).not.toHaveAttribute("aria-describedby");
    await expect(question(root)).toHaveValue(RETURNS);
    await expect(copy(root)).toHaveCount(0);
    // Said once, in the page's own status region.
    await expect(root.getByRole("status").filter({ hasText: "You can ask again now." })).toHaveCount(1);
    await expect(root.locator("article")).toHaveCount(0);
    await expect(result(root)).toHaveCount(0);
  });

  test("when the limit lifts, Today becomes the new UTC day, in the field and in Copy for a person, and a picked date stays", async ({ open, page }) => {
    await recordCopies(page);
    const root = await open("daily-limit-reached");
    await expect(root.getByLabel("Date")).toHaveAttribute("placeholder", "Today, November 22, 2026 (UTC)");
    await page.evaluate(() => {
      Date.now = () => Date.parse("2026-11-23T00:00:00Z");
    });
    await expect(root.getByLabel("Date")).toHaveAttribute("placeholder", "Today, November 23, 2026 (UTC)");
    // Over the length limit, Copy for a person gives the new day.
    await question(root).fill("x".repeat(1100));
    await copy(root).click();
    expect(await copied(page)).toContain("As of: November 23, 2026");
  });

  test("a tab that slept past midnight rolls over to the day it wakes on", async ({ open, page }) => {
    const root = await open("daily-limit-reached");
    await page.evaluate(() => {
      Date.now = () => Date.parse("2026-11-24T10:30:00Z");
    });
    await expect(root.getByLabel("Date")).toHaveAttribute("placeholder", "Today, November 24, 2026 (UTC)");
  });

  test("a date the person picked stays when the limit lifts", async ({ open, page }) => {
    const root = await open("daily-limit-reached");
    const date = root.getByLabel("Date");
    await date.fill("01/10/2026");
    await date.press("Tab");
    await page.evaluate(() => {
      Date.now = () => Date.parse("2026-11-23T00:00:00Z");
    });
    await expect(ask(root)).toHaveAttribute("aria-disabled", "false");
    await expect(date).toHaveValue("01/10/2026");
  });

  test("the same, with the story's own clock, shows no message and an enabled Ask", async ({ open }) => {
    const root = await open("daily-limit-over");
    await expect(root.getByText(TITLE)).toHaveCount(0);
    await expect(ask(root)).toHaveAttribute("aria-disabled", "false");
    await expect(question(root)).toHaveValue(RETURNS);
  });

  // A wrong clock (docs/specs/daily-limit-wrong-clock.md): the limit was reached at 23:57 UTC and the reply says 180 seconds.
  test.describe("on a wrong clock", () => {
    test.use({ timezoneId: "America/New_York" });
    const setNow = (page: Page, at: string) => page.evaluate((iso) => void (Date.now = () => Date.parse(iso)), at);
    const TRUE_TIME = "You can ask again at 7:00 PM your time (midnight UTC).";
    test("5 minutes fast: names 7:00 PM, enables 3 minutes later and not a day later, and says so once", async ({ open, page }) => {
      const root = await open("daily-limit-fast-clock");
      await expect(alerts(root)).toContainText(TRUE_TIME);
      await expect(ask(root)).toHaveAttribute("aria-disabled", "true");
      await setNow(page, "2026-11-23T00:04:59Z");
      await page.waitForTimeout(800);
      await expect(ask(root)).toHaveAttribute("aria-disabled", "true");
      await setNow(page, "2026-11-23T00:05:00Z");
      await expect(ask(root)).toHaveAttribute("aria-disabled", "false");
      await expect(root.getByText(TITLE)).toHaveCount(0);
      await expect(question(root)).toHaveValue(RETURNS);
      await expect(root.getByRole("status").filter({ hasText: "You can ask again now." })).toHaveCount(1);
    });

    test("5 minutes slow: names 7:00 PM, and Ask doesn't enable before the server's midnight", async ({ open, page }) => {
      const root = await open("daily-limit-slow-clock");
      await expect(alerts(root)).toContainText(TRUE_TIME);
      await setNow(page, "2026-11-22T23:54:59Z");
      await page.waitForTimeout(800);
      await expect(ask(root)).toHaveAttribute("aria-disabled", "true");
      await setNow(page, "2026-11-22T23:55:00Z");
      await expect(ask(root)).toHaveAttribute("aria-disabled", "false");
      await expect(root.getByRole("status").filter({ hasText: "You can ask again now." })).toHaveCount(1);
    });

    test("on a slow clock, Today is the new UTC day when the limit lifts, though the device is still on the old one", async ({ open, page }) => {
      const root = await open("daily-limit-slow-clock");
      await expect(root.getByLabel("Date")).toHaveAttribute("placeholder", "Today, November 22, 2026 (UTC)");
      await setNow(page, "2026-11-22T23:55:00Z");
      await expect(root.getByLabel("Date")).toHaveAttribute("placeholder", "Today, November 23, 2026 (UTC)");
    });

    test("on a fast clock, with the focus on Copy for a person, which goes, the focus moves to Ask", async ({ open, page }) => {
      const root = await open("daily-limit-fast-clock");
      await copy(root).focus();
      await setNow(page, "2026-11-23T00:05:00Z");
      await expect(copy(root)).toHaveCount(0);
      await expect(ask(root)).toBeFocused();
    });

    // Both clocks are controlled: Date.now by `setNow`, and performance.now, which counts real time, by adding what has "passed".
    const passTime = (page: Page, ms: number) =>
      page.evaluate((add) => {
        const was = performance.now.bind(performance);
        performance.now = () => was() + add;
      }, ms);

    test("a clock corrected during the wait lifts the limit at the server's midnight, not 3 hours after", async ({ open, page }) => {
      // 3 hours fast, the limit reached at 12:00 UTC, a 12 hour wait. The clock is set right and the 12 hours have passed.
      const root = await open("daily-limit-fast-clock-three-hours");
      await expect(alerts(root)).toContainText(TRUE_TIME);
      await setNow(page, "2026-11-23T00:00:00Z");
      await passTime(page, 43_200_000);
      await expect(ask(root)).toHaveAttribute("aria-disabled", "false");
      await expect(root.getByText(TITLE)).toHaveCount(0);
      await expect(root.getByRole("status").filter({ hasText: "You can ask again now." })).toHaveCount(1);
    });

    test("a slow clock moved forward lifts early, and asking then shows the limit again with the question kept", async ({ open, page }) => {
      const root = await open("daily-limit-slow-clock-twice");
      await setNow(page, "2026-11-23T00:30:00Z");
      await expect(ask(root)).toHaveAttribute("aria-disabled", "false");
      // A known limit: the early lift also rolls "Today" early, to the day the limit was to lift on, and it doesn't go back.
      await expect(root.getByLabel("Date")).toHaveAttribute("placeholder", "Today, November 23, 2026 (UTC)");
      await ask(root).click();
      await expect(alerts(root)).toContainText(TITLE);
      await expect(ask(root)).toHaveAttribute("aria-disabled", "true");
      await expect(question(root)).toHaveValue(RETURNS);
    });

    test("3 hours fast, woken at 21:30 UTC on the 23rd (the clock reads 00:30 on the 24th): Today is the 23rd", async ({ open, page }) => {
      const root = await open("daily-limit-fast-clock-three-hours");
      await setNow(page, "2026-11-24T00:30:00Z");
      await expect(ask(root)).toHaveAttribute("aria-disabled", "false");
      await expect(root.getByLabel("Date")).toHaveAttribute("placeholder", "Today, November 23, 2026 (UTC)");
    });

    test("2 hours slow, just after the next midnight UTC (the clock reads 22:05 on the 23rd): Today is the 24th", async ({ open, page }) => {
      const root = await open("daily-limit-slow-clock-two-hours");
      await setNow(page, "2026-11-23T22:05:00Z");
      await expect(ask(root)).toHaveAttribute("aria-disabled", "false");
      await expect(root.getByLabel("Date")).toHaveAttribute("placeholder", "Today, November 24, 2026 (UTC)");
    });

    test("a lifted limit stays lifted when the clock is set back, and Today does not go back", async ({ open, page }) => {
      const root = await open("daily-limit-slow-clock");
      await setNow(page, "2026-11-22T23:55:00Z");
      await expect(ask(root)).toHaveAttribute("aria-disabled", "false");
      await expect(root.getByLabel("Date")).toHaveAttribute("placeholder", "Today, November 23, 2026 (UTC)");
      await setNow(page, "2026-11-22T23:40:00Z");
      // Typing renders the page again, as any later change does.
      await question(root).fill(`${RETURNS} Please.`);
      await page.waitForTimeout(600);
      await expect(ask(root)).toHaveAttribute("aria-disabled", "false");
      await expect(root.getByText(TITLE)).toHaveCount(0);
      await expect(root.getByLabel("Date")).toHaveAttribute("placeholder", "Today, November 23, 2026 (UTC)");
    });

    test.describe("read in UTC", () => {
      test.use({ timezoneId: "UTC" });
      test("5 minutes fast, the clock already past midnight: the message still says tomorrow, and so does the copy", async ({ open, page }) => {
        await recordCopies(page);
        const root = await open("daily-limit-fast-clock");
        await expect(alerts(root)).toContainText("You can ask again tomorrow at 12:00 AM your time (midnight UTC).");
        await copy(root).click();
        await expect.poll(() => copied(page)).toContain("You can ask again tomorrow at 12:00 AM");
      });
    });

    test.describe("read in Asia/Kolkata", () => {
      test.use({ timezoneId: "Asia/Kolkata" });
      test("2 hours slow: tomorrow goes when the reader's day really turns, not 2 hours later", async ({ open, page }) => {
        const root = await open("daily-limit-slow-clock-two-hours");
        await expect(alerts(root)).toContainText("You can ask again tomorrow at 5:30 AM your time (midnight UTC).");
        // 00:30 on the 23rd in Kolkata, while the device still reads 22:30 on the 22nd.
        await setNow(page, "2026-11-22T17:00:00Z");
        await expect(root.getByText("You can ask again at 5:30 AM your time (midnight UTC).")).toBeVisible();
      });
    });

    test("the story's own clock moves the same way, and ends with Ask enabled and the question unsent", async ({ open }) => {
      const root = await open("daily-limit-over-fast-clock");
      await expect(ask(root)).toHaveAttribute("aria-disabled", "false");
      await expect(question(root)).toHaveValue(RETURNS);
    });
  });

  // The stories' clock is noon UTC: the same day in New York, and the day before in Kolkata and UTC.
  for (const [timezoneId, time, when] of [["America/New_York", "7:00 PM", "at"], ["Asia/Kolkata", "5:30 AM", "tomorrow at"], ["UTC", "12:00 AM", "tomorrow at"]] as const) {
    test.describe(`read in ${timezoneId}`, () => {
      test.use({ timezoneId });
      test(`the time is ${time}, ${when === "at" ? "today" : "tomorrow"}`, async ({ open }) => {
        const root = await open("daily-limit-reached");
        await expect(alerts(root)).toContainText(`You can ask again ${when} ${time} your time (midnight UTC).`);
      });
    });
  }

  test.describe("tomorrow goes when the reader's own day turns", () => {
    test.use({ timezoneId: "America/New_York" });
    // The clock starts at 11 PM on the 21st in New York, and the reset is 7 PM on the 22nd.
    test("the word goes, the copy follows, and nothing is announced again", async ({ open, page }) => {
      await recordCopies(page);
      const root = await open("daily-limit-until-tomorrow");
      await expect(alerts(root)).toContainText("You can ask again tomorrow at 7:00 PM your time (midnight UTC).");
      // Left live only long enough to be announced once.
      await expect(page.locator("#storybook-root .cds--inline-notification")).toHaveAttribute("aria-live", "off");
      await page.locator("#storybook-root .cds--inline-notification").evaluate((el) => el.setAttribute("data-same-node", "yes"));
      await copy(root).click();
      expect(await copied(page)).toContain("You can ask again tomorrow at 7:00 PM");
      // Past midnight in New York (12:30 AM on the 22nd).
      await page.evaluate(() => {
        Date.now = () => Date.parse("2026-11-22T05:30:00Z");
      });
      const notice = page.locator("#storybook-root .cds--inline-notification");
      await expect(notice).toContainText("You can ask again at 7:00 PM your time (midnight UTC).");
      await expect(notice).not.toContainText("tomorrow");
      // The same element, still not live: the change is not announced.
      await expect(notice).toHaveAttribute("data-same-node", "yes");
      await expect(notice).toHaveAttribute("aria-live", "off");
      await expect(root.getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
      await copy(root).click();
      const text = (await copied(page))!;
      expect(text).toContain("You can ask again at 7:00 PM");
      expect(text).not.toContain("tomorrow");
    });
  });

  test("a 1,000 character question and a one character question fit at 375px with no sideways scroll", async ({ open, page }) => {
    await page.setViewportSize(PHONE);
    for (const state of ["daily-limit-reached", "daily-limit-longest-string", "daily-limit-shortest-question", "daily-limit-over"]) {
      const root = await open(state);
      expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), state).toBeLessThanOrEqual(PHONE.width);
      if (state !== "daily-limit-over") await expect(alerts(root), state).toBeVisible();
    }
  });
});

test.describe("whether an attempt used a question", () => {
  test("a server error says it didn't use one", async ({ open }) => {
    const root = await open("failed");
    await expect(alerts(root)).toContainText("Something went wrong on Canon's side. This attempt didn't use up a question.");
    await expect(root.getByRole("button", { name: "Ask again" })).toBeVisible();
  });

  test("a server error that isn't Canon's says it may still count, and keeps Ask again", async ({ open }) => {
    const root = await open("server-error-not-canons");
    await expect(alerts(root)).toContainText("Something went wrong on Canon's side. This attempt may still count as a question.");
    await expect(alerts(root)).not.toContainText("didn't use up");
    await expect(root.getByRole("button", { name: "Ask again" })).toBeVisible();
    await expect(root.getByRole("button", { name: "Reload page" })).toHaveCount(0);
  });

  test("a lost connection says it may still count", async ({ open }) => {
    const root = await open("network-error");
    await expect(alerts(root)).toContainText("The connection to Canon was lost. If Canon had already answered, it may still count.");
    await expect(alerts(root)).not.toContainText("didn't use up");
  });

  test("a reply that isn't Canon's says it may still count", async ({ open }) => {
    for (const state of ["unknown-error", "missing-optional-fields"]) {
      const root = await open(state);
      await expect(alerts(root), state).toContainText("Canon got a reply it didn't understand. This attempt may still count as a question.");
    }
  });

  test("too many requests says nothing about the count and keeps its countdown", async ({ open }) => {
    const root = await open("too-many-requests");
    await expect(alerts(root)).toContainText("Too many requests came from your network in the last minute.");
    await expect(alerts(root)).not.toContainText(/attempt|use up|still count/);
    await expect(root.getByRole("button", { name: /^Ask again/ })).toContainText(/in \d+ seconds/);
  });

  test("every failure, whatever it is, has Copy for a person with the same sentence", async ({ open, page }) => {
    await recordCopies(page);
    for (const [state, sentence] of <[string, string][]>[
      ["failed", "This attempt didn't use up a question."],
      ["network-error", "it may still count."],
      ["unknown-error", "This attempt may still count as a question."],
      ["missing-optional-fields", "This attempt may still count as a question."],
    ]) {
      const root = await open(state);
      await expect(copy(result(root)), state).toBeVisible();
      await copy(result(root)).click();
      expect(await copied(page), state).toContain(`What happened: ${(await alerts(root).innerText()).replace(/^[\s\S]*?\n/, "").replace(/\s+/g, " ").trim()}`);
      expect(await copied(page), state).toContain(sentence);
    }
  });
});

test.describe("a date that can't be read, when the sign-in panel takes over (the owner's ruling, 2026-12-19)", () => {
  const panel = (root: Locator) => root.getByRole("group", { name: "Sign in to get your answer" });

  test("the panel, Copy for a person and the field afterwards use the date the question was last sent with", async ({ open, page }) => {
    await recordCopies(page);
    const root = await open("session-ended-after-an-unreadable-date");
    await expect(panel(root)).toContainText(RETURNS);
    await expect(panel(root)).toContainText("As of January 10, 2026");
    await copy(root).click();
    expect(await copied(page)).toContain("As of: January 10, 2026");
    await root.getByRole("link", { name: "Sign in" }).click();
    await expect(question(root)).toHaveValue(RETURNS);
    await expect(root.getByLabel("Date")).toHaveValue("01/10/2026");
  });

  test("a question sent with no date stays today", async ({ open, page }) => {
    await recordCopies(page);
    const root = await open("session-ended-after-an-unreadable-date-none-sent");
    await expect(panel(root)).toContainText(RETURNS);
    await expect(panel(root)).not.toContainText("As of");
    await root.getByRole("link", { name: "Sign in" }).click();
    await expect(question(root)).toHaveValue(RETURNS);
    await expect(root.getByLabel("Date")).toHaveValue("");
  });

  test("Reload page with text that can't be read, for a question sent with no date, brings back today", async ({ open }) => {
    const root = await open("unknown-error");
    const date = root.getByLabel("Date");
    await date.fill("not a date");
    await date.press("Tab");
    await root.getByRole("button", { name: "Reload page" }).click();
    await expect(question(root)).toBeFocused();
    await expect(date).toHaveValue("");
  });

  test("a field emptied on purpose still means today", async ({ open }) => {
    const root = await open("lost-then-session-ended");
    const date = root.getByLabel("Date");
    await date.fill("");
    await date.press("Tab");
    await root.getByRole("button", { name: /^Ask again/ }).click();
    await expect(panel(root)).not.toContainText("As of");
  });
});

test.describe("an unknown error", () => {
  test("offers Reload page, then Copy for a person, and no Ask again", async ({ open, page }) => {
    for (const state of ["unknown-error", "missing-optional-fields"]) {
      const root = await open(state);
      const buttons = await result(root).locator("button.cds--btn").allInnerTexts();
      expect(buttons.map((text) => text.trim()), state).toEqual(["Reload page", "Copy for a person"]);
      await expect(root.getByRole("button", { name: /Ask again/ }), state).toHaveCount(0);
      // By keyboard: the focus is on the result, then Tab reaches each in order.
      await expect(result(root), state).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(root.getByRole("button", { name: "Reload page" }), state).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(copy(root), state).toBeFocused();
    }
  });

  test("Reload page puts the question and its date back, unsent", async ({ open }) => {
    // Pressed with a real click: the story's play function does the same, and fails unless one request was made.
    const root = await open("reloaded-after-unknown-error");
    await expect(question(root)).toHaveValue(RETURNS);
    await expect(root.getByLabel("Date")).toHaveValue("01/10/2026");
    await expect(question(root)).toBeFocused();
    await expect(result(root)).toHaveCount(0);
  });

  /** The box edited after the failure, or emptied: what is in it now comes back, or the sent question when it is empty. */
  for (const [name, change, back] of [
    ["the question edited", (root: Locator) => question(root).fill("Can I return a gift card?"), "Can I return a gift card?"],
    ["the box emptied", (root: Locator) => question(root).fill(""), RETURNS],
    ["only spaces in the box", (root: Locator) => question(root).fill("   \n "), RETURNS],
  ] as const) {
    test(`Reload page with ${name} brings back ${back === RETURNS ? "the sent question" : "the edit"}`, async ({ open }) => {
      const root = await open("unknown-error");
      await change(root);
      await root.getByRole("button", { name: "Reload page" }).click();
      await expect(question(root)).toHaveValue(back);
      await expect(question(root)).toBeFocused();
      await expect(result(root)).toHaveCount(0);
    });
  }

  test("a day changed before Reload page comes back, and is the day Ask keeps after it", async ({ open }) => {
    const root = await open("unknown-error");
    const date = root.getByLabel("Date");
    await date.fill("02/01/2026");
    await date.press("Tab");
    await root.getByRole("button", { name: "Reload page" }).click();
    // The page starts over a tick after the press, and puts the focus in the box when it has.
    await expect(question(root)).toBeFocused();
    await expect(date).toHaveValue("02/01/2026");
    // Change it, press Ask, read the field: the press builds the picker again, and it must not go back to the day it came with.
    await date.fill("03/05/2026");
    await date.press("Tab");
    await ask(root).click();
    await expect(root.getByRole("group", { name: /^Answer to: / })).toBeVisible();
    await root.getByRole("button", { name: "Ask another question" }).click();
    await expect(date).toHaveValue("03/05/2026");
  });

  test("a day cleared after the reload stays cleared when Ask is pressed", async ({ open }) => {
    const root = await open("reloaded-after-unknown-error");
    const date = root.getByLabel("Date");
    await expect(date).toHaveValue("01/10/2026");
    await date.fill("");
    await date.press("Tab");
    await ask(root).click();
    await expect(root.getByRole("group", { name: /^Answer to: / })).toBeVisible();
    await root.getByRole("button", { name: "Ask another question" }).click();
    await expect(date).toHaveValue("");
  });

  test("the question is kept only through the reload, and not left in the tab's storage after", async ({ open, page }) => {
    const root = await open("unknown-error");
    expect(await page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith("canon:ask:kept:")))).toEqual([]);
    await root.getByRole("button", { name: "Reload page" }).click();
    await expect(question(root)).toBeFocused();
    await expect(question(root)).toHaveValue(RETURNS);
    expect(await page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith("canon:ask:kept:")))).toEqual([]);
  });

  test("every failure fits at 375px with no sideways scroll", async ({ open, page }) => {
    await page.setViewportSize(PHONE);
    for (const state of ["failed", "network-error", "unknown-error", "missing-optional-fields", "reloaded-after-unknown-error"]) {
      await open(state);
      expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), state).toBeLessThanOrEqual(PHONE.width);
    }
  });
});
