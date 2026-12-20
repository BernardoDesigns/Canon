/**
 * The clause page (docs/specs/s1b-clause-page.md), inside the real app shell, on the built Storybook. Run with
 * `npm run test:storybook -- tests/storybook/clause-page.spec.ts`. The promises' `Kept when:` answers are asserted
 * here word for word. In the journey stories the page's own links stand in for the router, and the shell's "Ask"
 * link for the menu.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { test as base } from "./fixtures.ts";

const PHONE = { width: 375, height: 667 };
const STATES = [
  "default", "older-version-to-compare", "replaced-rule", "sources-disagree", "nothing-to-compare", "missing-optional-fields", "rule-in-two-documents",
  "needs-review-unverified", "shortest-content", "longest-string", "least-room", "opened-from-shared-link", "loading", "cant-load", "too-many-requests",
  "signed-out", "not-on-the-list", "no-such-clause", "try-again", "answer-on-the-ask-page", "opened-from-an-answer",
];

const test = base.extend<{ open: (state: string) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    // A play function that throws is logged and the story still finishes, so read the log.
    const played: string[] = [];
    page.on("console", (message) => message.type() === "error" && !/^Failed to load resource/.test(message.text()) && played.push(message.text()));
    await use(async (state) => {
      await openStory(`clause-clause-page--${state}`);
      expect(played, `the ${state} story's play function`).toEqual([]);
      return page.locator("#storybook-root");
    });
  },
});

const quoteLink = (root: Locator) => root.getByRole("link", { name: /^Return window, version/ }).first();
const title = (root: Locator) => root.getByRole("heading", { level: 1 });
const way = (root: Locator, name: string) => root.getByRole("link", { name, exact: true });
const scrolled = (page: Page) => page.evaluate(() => window.scrollY);
/** What the person reads in each quote, marks and all. */
const quotes = (root: Locator) => root.locator("blockquote");

test("no state scrolls sideways on a phone", async ({ page, open }) => {
  test.setTimeout(STATES.length * 10_000);
  await page.setViewportSize(PHONE);
  for (const state of STATES) {
    await open(state);
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), state).toBeLessThanOrEqual(PHONE.width);
  }
});

test.describe("the quote", () => {
  test("is exactly what the source says", async ({ open }) => {
    const root = await open("older-version-to-compare");
    await expect(quotes(root)).toHaveText("Items may be returned within 14 days of delivery for a refund to your original payment method.");
    const old = await open("replaced-rule");
    await expect(quotes(old)).toHaveText(/^You may return most items within 30 days of delivery/);
  });

  test("comes first, then the plain words with the AI label, then the policy as plain text", async ({ open }) => {
    const root = await open("default");
    const text = await root.locator("article").innerText();
    expect(text.indexOf("Quoted from source")).toBeLessThan(text.indexOf("In plain words"));
    const at = (label: RegExp) => text.search(label);
    expect(at(/In plain words/)).toBeGreaterThan(at(/Quoted from source/));
    expect(at(/\nSources?\n/)).toBeGreaterThan(at(/In plain words/));
    expect(at(/\nVersions\n/)).toBeGreaterThan(at(/\nSources?\n/));
    expect(at(/\nPolicy\n/)).toBeGreaterThan(at(/\nVersions\n/));
    await expect(root.getByRole("button", { name: /How this was made/ })).toBeVisible();
    await expect(root.getByRole("link", { name: "Returns" })).toHaveCount(0);
  });

  test("the page shows the source, one for each document, and one quote only", async ({ open }) => {
    for (const state of ["nothing-to-compare", "older-version-to-compare", "sources-disagree"]) await expect(quotes(await open(state))).toHaveCount(1);
    const root = await open("nothing-to-compare");
    await expect(root.getByText("Source", { exact: true })).toBeVisible();
    const two = await open("rule-in-two-documents");
    await expect(two.getByText("Sources", { exact: true })).toBeVisible();
    await expect(two.locator("figcaption").getByText(/^raw\//)).toHaveCount(2);
  });

  test("the shortest and the longest are shown whole", async ({ open }) => {
    const short = await open("shortest-content");
    expect((await quotes(short).first().innerText()).length).toBe(61);
    const long = await open("longest-string");
    expect((await quotes(long).first().innerText()).length).toBe(250);
  });
});

test("the versions are listed with their dates, this one marked and the others linked, and the status line has the dates", async ({ open }) => {
  const old = await open("replaced-rule");
  await expect(old.getByText("Version 1, this page")).toBeVisible();
  await expect(way(old, "Version 2")).toHaveAttribute("href", "/halden-goods/clauses/returns-window%40v2");
  await expect(old.locator("article header")).toContainText("Not in force Ended February 28, 2026");
  const current = await open("older-version-to-compare");
  await expect(way(current, "Version 1")).toHaveAttribute("href", "/halden-goods/clauses/returns-window%40v1");
  await expect(current.locator("article header")).toContainText("In force Since March 1, 2026");
  const single = await open("nothing-to-compare");
  await expect(single.getByText("Version 1, this page")).toBeVisible();
  await expect(single.getByRole("link", { name: /^Version/ })).toHaveCount(0);
  // The date is said in the status line and in Versions, never again under the quote.
  await expect(single.locator("figcaption")).not.toContainText("since");
});

test("the tab names the clause, and the way back is only as wide as its words", async ({ page, open }) => {
  const root = await open("older-version-to-compare");
  await expect(page).toHaveTitle("Return window, version 2 · Canon");
  const back = way(root, "Ask a question");
  const link = (await back.boundingBox())!;
  const column = (await root.locator("article").boundingBox())!;
  expect(link.width).toBeLessThan(column.width / 2);
});

test("every state has one level-one heading, and signed out speaks of reading a clause", async ({ open }) => {
  for (const state of ["loading", "cant-load", "too-many-requests", "signed-out", "not-on-the-list", "no-such-clause"]) {
    await expect(title(await open(state)), state).toHaveCount(1);
  }
  const out = await open("signed-out");
  await expect(out).not.toContainText("live answers");
  await expect(out.getByText("Clauses are for people on Canon's list.")).toBeVisible();
});

test.describe("a rule that is no longer in force, or that another source disagrees with", () => {
  test("says so above the quote", async ({ open }) => {
    const replaced = await open("replaced-rule");
    const warning = replaced.getByText("This version is no longer in force");
    await expect(warning).toBeVisible();
    await expect(replaced.getByText("Version 2 replaced it on March 1, 2026.")).toBeVisible();
    expect((await warning.boundingBox())!.y).toBeLessThan((await quotes(replaced).first().boundingBox())!.y);
    await expect(await open("default").then((r) => r.getByText("no longer in force"))).toHaveCount(0);
    const disagree = await open("sources-disagree");
    await expect(disagree.getByText("Another source disagrees")).toBeVisible();
  });

  test("needs review shows, and Unverified is a small label before its sentence", async ({ open }) => {
    const root = await open("needs-review-unverified");
    await expect(root.getByText("This clause needs review")).toBeVisible();
    const text = await root.locator("article p").filter({ hasText: "working from abroad" }).innerText();
    expect(text).toMatch(/working from abroad\.\s*Unverified\s*The details are said/);
    expect(text).not.toContain("[Unverified]");
  });
});

test.describe("a clause that can't be shown", () => {
  test("one that doesn't exist says so, in the same words wherever it comes from", async ({ open }) => {
    const root = await open("no-such-clause");
    await expect(title(root)).toHaveText("No such clause for this company.");
    await expect(root.getByRole("button", { name: "Try again" })).toHaveCount(0);
  });

  test("one that can't load says why and offers Try again; once it loads, the focus is on its title", async ({ open }) => {
    const failed = await open("cant-load");
    await expect(failed.getByText("Something went wrong on Canon's side.")).toBeVisible();
    await expect(failed.getByRole("button", { name: "Try again" })).toBeVisible();
    const root = await open("try-again");
    await expect(title(root)).toHaveText("Return window");
    await expect(title(root)).toBeFocused();
    await expect(root.getByRole("button", { name: /Try again/ })).toHaveCount(0);
  });

  test("too many requests counts down on the button", async ({ open }) => {
    const root = await open("too-many-requests");
    await expect(root.getByRole("button", { name: /^Try again/ })).toHaveAttribute("aria-disabled", "true");
    await expect(root.getByRole("status").filter({ hasText: "You can try again in 42 seconds." })).toHaveCount(1);
  });

  test("signed out and not on the list offer Sign in and Use another account, and come back to the same clause", async ({ open }) => {
    const out = await open("signed-out");
    const back = encodeURIComponent("/halden-goods/clauses/returns-window%40v2");
    await expect(out.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", `/api/auth/signin?callbackUrl=${back}`);
    const off = await open("not-on-the-list");
    await expect(off.getByText("This account isn't on the list", { exact: true })).toBeVisible();
    await expect(off.getByRole("link", { name: "Use another account" })).toHaveAttribute("href", `/api/auth/signout?callbackUrl=${back}`);
  });

  test("while it loads, that is said", async ({ open }) => {
    await expect((await open("loading")).getByText("Loading the clause")).toBeVisible();
  });
});

test.describe("from an answer", () => {
  test("each quote is named by its clause's real title and version, and links to its page", async ({ open }) => {
    const root = await open("answer-on-the-ask-page");
    await expect(quoteLink(root)).toHaveAttribute("href", /^\/halden-goods\/clauses\/returns-window%40v\d$/);
    for (const link of await root.getByRole("list", { name: "Quotes" }).getByRole("link").all()) {
      await expect(link).toHaveAccessibleName(/, version \d$/);
      expect(await link.innerText()).not.toMatch(/\//);
    }
  });

  test("the clause has the way back to the answer, and the answer is as it was, with the focus on the quote opened", async ({ page, open }) => {
    await page.setViewportSize(PHONE);
    const root = await open("answer-on-the-ask-page");
    const link = quoteLink(root);
    // Scrolled down to the quote, as someone reading the answer would be, and not left to the click to do.
    await link.evaluate((el) => el.scrollIntoView({ block: "center" }));
    expect(await scrolled(page)).toBeGreaterThan(100);
    const href = await link.getAttribute("href");
    const top = (await link.boundingBox())!.y;
    await link.click();
    await expect(way(root, "Back to your answer")).toBeVisible();
    await expect(way(root, "Ask a question")).toHaveCount(0);
    await way(root, "Back to your answer").click();
    const same = root.locator(`a[href="${href}"]`);
    await expect(same).toBeFocused();
    await expect.poll(async () => Math.abs((await same.boundingBox())!.y - top)).toBeLessThan(2);
    // The question picked is still picked, and nothing was asked again.
    await expect(root.getByRole("group", { name: /^Answer to/ })).toBeVisible();
    await expect(root.getByRole("button", { pressed: true })).toHaveCount(0);
  });

  test("coming back by the menu moves nothing", async ({ page, open }) => {
    const root = await open("answer-on-the-ask-page");
    await quoteLink(root).click();
    await root.getByRole("link", { name: "Ask", exact: true }).click();
    await expect(root.getByRole("group", { name: /^Answer to/ })).toBeVisible();
    await expect(quoteLink(root)).not.toBeFocused();
    expect(await scrolled(page)).toBe(0);
  });
});

test("from a shared link there is no answer to go back to, so it offers Ask a question", async ({ open }) => {
  const root = await open("opened-from-shared-link");
  await expect(way(root, "Ask a question")).toHaveAttribute("href", "/halden-goods/ask");
  await expect(way(root, "Back to your answer")).toHaveCount(0);
});
