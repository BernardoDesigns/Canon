/**
 * The clause page (docs/specs/s1b-clause-page.md), inside the real app shell, on the built Storybook. Run with
 * `npm run test:storybook -- tests/storybook/clause-page.spec.ts`. The promises' `Kept when:` answers are asserted
 * here word for word. In the journey stories the page's own links stand in for the router, and the shell's "Ask"
 * link for the menu.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { sourcesLine, test as base } from "./fixtures.ts";

const PHONE = { width: 375, height: 667 };
const STATES = [
  "default", "older-version-to-compare", "replaced-rule", "sources-disagree", "may-be-out-of-date", "both-may-be-right", "settled", "settled-answer", "settled-least-room", "conflict-and-needs-review", "longest-conflict-title", "nothing-marked", "nothing-to-compare", "missing-optional-fields", "rule-in-two-documents",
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

const marks = (root: Locator) => root.locator("blockquote mark");
/** The quote's characters with the marks taken out of the picture: what a person copies. */
const words = (root: Locator, at: number) => quotes(root).nth(at).evaluate((el) => el.textContent);

test.describe("the quote", () => {
  test("is exactly what the source says", async ({ open }) => {
    const root = await open("older-version-to-compare");
    await expect(quotes(root).first()).toHaveText("Items may be returned within 14 days of delivery for a refund to your original payment method.");
    const old = await open("replaced-rule");
    await expect(quotes(old).first()).toHaveText(/^You may return most items within 30 days of delivery/);
    // Inside the marks the characters are the source's, whole.
    expect(await words(old, 0)).toMatch(/^You may return most items within 30 days of delivery/);
  });

  test("the plain words lead with the AI label, then any warning, then The evidence over the quote, then the policy as plain text", async ({ open }) => {
    const root = await open("default");
    const text = await root.locator("article").innerText();
    const at = (label: RegExp) => text.search(label);
    expect(at(/In plain words/)).toBeLessThan(at(/The evidence/));
    expect(at(/The evidence/)).toBeLessThan(at(/Quoted from source/));
    expect(at(/\nSources?\n/)).toBeGreaterThan(at(/Quoted from source/));
    expect(at(/\nVersions\n/)).toBeGreaterThan(at(/\nSources?\n/));
    expect(at(/\nPolicy\n/)).toBeGreaterThan(at(/\nVersions\n/));
    await expect(root.getByRole("button", { name: /How this was made/ })).toBeVisible();
    await expect(root.getByRole("link", { name: "Returns" })).toHaveCount(0);
    const head = (await root.locator("article header").boundingBox())!;
    const lead = (await root.getByText("In plain words").boundingBox())!;
    expect(lead.y).toBeGreaterThan(head.y);
  });

  test("one version and no conflict says No change since, and keeps its Source and Versions", async ({ open }) => {
    const root = await open("nothing-to-compare");
    await expect(quotes(root)).toHaveCount(1);
    await expect(marks(root)).toHaveCount(0);
    await expect(root.getByText(/^No change since \w+ \d+, \d{4}$/)).toBeVisible();
    await expect(root.getByText("Source", { exact: true })).toBeVisible();
    await expect(root.getByText("Version 1, this page")).toBeVisible();
    await expect(root.getByRole("link", { name: /^Version/ })).toHaveCount(0);
    // The caption names the version, and the date is said in the status line and in Versions, never again under the quote.
    await expect(root.locator("figcaption")).toContainText("Version 1");
    await expect(root.locator("figcaption")).not.toContainText(/since|Cookies/);
  });

  test("the link to the other wording is only as wide as its words", async ({ open }) => {
    const root = await open("older-version-to-compare");
    const link = (await way(root, "Version 1").boundingBox())!;
    const caption = (await root.locator("figcaption").nth(1).boundingBox())!;
    expect(link.width).toBeLessThan(caption.width / 2);
  });

  test("with another wording, the sources and versions are left out, and each wording has its dates and file", async ({ open }) => {
    const root = await open("older-version-to-compare");
    await expect(root.getByText("Versions", { exact: true })).toHaveCount(0);
    await expect(root.getByText("Source", { exact: true })).toHaveCount(0);
    await expect(root.getByText("No change since")).toHaveCount(0);
    await expect(root.locator("figcaption")).toHaveCount(2);
    for (const caption of await root.locator("figcaption").all()) await expect(caption).toContainText(/raw\/.+\.md/);
    await expect(root.locator("figcaption").first()).toContainText("In force since March 1, 2026");
    await expect(root.locator("figcaption").nth(1)).toContainText("to February 28, 2026");
    const two = await open("rule-in-two-documents");
    await expect(two.getByText("Sources", { exact: true })).toBeVisible();
    await expect(two.locator("figcaption").getByText(/^raw\//)).toHaveCount(2);
  });

  test("the shortest and the longest are shown whole", async ({ open }) => {
    const short = await open("shortest-content");
    expect((await words(short, 0))!.length).toBe(61);
    // The data's longest quote, Refund timing (Terms of Service), is 174 characters (the SPEC's 162 left some out).
    expect((await words(short, 1))!.length).toBe(174);
    const long = await open("longest-string");
    expect((await words(long, 0))!.length).toBe(174);
  });
});

test.describe("the other wording", () => {
  // Promise: the judgement comes from the evidence side by side. Kept when "Earlier version" + "30 days".
  test("an older version sits under the quote, labelled and with what differs marked in both", async ({ open }) => {
    const root = await open("older-version-to-compare");
    await expect(root.getByText(/^Earlier version, until February 28, 2026$/)).toBeVisible();
    await expect(quotes(root).nth(1)).toContainText("30 days");
    await expect(quotes(root).nth(1).locator("mark", { hasText: "30" })).toHaveCount(1);
    await expect(quotes(root).first().locator("mark", { hasText: "14" })).toHaveCount(1);
    await expect(marks(root).first()).toHaveCSS("text-decoration-line", "underline");
    const text = await root.locator("article").innerText();
    expect(text.indexOf("Quoted from source")).toBeLessThan(text.indexOf("Earlier version"));
  });

  test("both wordings mark one set of differences: the words left unmarked are the same, in the same order, on each side", async ({ open }) => {
    for (const state of ["older-version-to-compare", "replaced-rule"]) {
      const root = await open(state);
      const kept = async (at: number) =>
        (await quotes(root).nth(at).evaluate((el) => [...el.children].filter((c) => c.tagName !== "MARK").map((c) => c.textContent).join(" ")))
          .toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").split(/\s+/).filter(Boolean);
      const mine = await kept(0);
      expect(mine.length, state).toBeGreaterThan(3);
      expect(await kept(1), state).toEqual(mine);
    }
    // "may" and "items" are in both quotes: each is marked on both sides or on neither.
    const root = await open("older-version-to-compare");
    for (const word of ["may", "items"]) {
      const marked = async (at: number) => (await quotes(root).nth(at).locator("mark").allInnerTexts()).join(" ").toLowerCase().includes(word);
      expect(await marked(0), word).toBe(await marked(1));
    }
  });

  test("the same two wordings are marked the same from either version's page", async ({ open }) => {
    const marksOf = async (root: Locator, at: number) => quotes(root).nth(at).locator("mark").allInnerTexts();
    const newest = await open("older-version-to-compare");
    const [newMine, newTheirs] = [await marksOf(newest, 0), await marksOf(newest, 1)];
    const oldest = await open("replaced-rule");
    expect(await marksOf(oldest, 0)).toEqual(newTheirs);
    expect(await marksOf(oldest, 1)).toEqual(newMine);
    expect(newMine.length).toBeGreaterThan(0);
  });

  test("a newer version is labelled with its date and linked", async ({ open }) => {
    const root = await open("replaced-rule");
    await expect(root.getByText(/^Newer version, from March 1, 2026$/)).toBeVisible();
    await expect(way(root, "Version 2")).toHaveAttribute("href", "/halden-goods/clauses/returns-window%40v2");
    await expect(root.locator("article header")).toContainText("Not in force Ended February 28, 2026");
    const current = await open("older-version-to-compare");
    await expect(way(current, "Version 1")).toHaveAttribute("href", "/halden-goods/clauses/returns-window%40v1");
    await expect(current.locator("article header")).toContainText("In force Since March 1, 2026");
  });

  // Promise: another source has a way to see it. Kept when "Another source" + "Refund timing (Terms of Service)" + "terms-of-service.md".
  test("another source is named, linked and shows its file, with the two values the conflict names marked", async ({ open }) => {
    // The shipping page's clause is read, and the Terms of Service's wording is the other.
    const root = await open("shortest-content");
    await expect(root.getByText("Another source", { exact: true })).toBeVisible();
    const link = root.getByRole("link", { name: "Refund timing (Terms of Service)" });
    await expect(link).toHaveAttribute("href", /\/halden-goods\/clauses\/refund-timing-terms%40v1$/);
    await expect(root.locator("figcaption").filter({ hasText: "Refund timing (Terms of Service)" })).toContainText("terms-of-service.md");
    await expect(marks(root)).toHaveText(["5 days", "10 business days"]);
  });

  test("when the conflict's values are in neither quote nothing is marked, and both wordings show", async ({ open }) => {
    const root = await open("nothing-marked");
    await expect(quotes(root)).toHaveCount(2);
    await expect(marks(root)).toHaveCount(0);
  });

  test("a mark is an underline as well as a colour", async ({ open }) => {
    const mark = marks(await open("older-version-to-compare")).first();
    await expect(mark).toHaveCSS("text-decoration-line", "underline");
    await expect(mark).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  });

  test("the evidence rises in, and with reduced motion it shows at once", async ({ page, open }) => {
    const root = await open("default");
    await expect(root.locator("section h2", { hasText: "The evidence" }).locator("..")).toHaveCSS("animation-duration", "0.24s");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(root.locator("section h2", { hasText: "The evidence" }).locator("..")).toHaveCSS("animation-name", "none");
  });

  test("the way back works from the clause and from the other wording's page, and focus stays put on load", async ({ page, open }) => {
    // Below 66rem a quote opens the page. From it, the panel (clause-panel.spec.ts).
    await page.setViewportSize(PHONE);
    const root = await open("opened-from-an-answer");
    await expect(page.locator(":focus")).toHaveCount(0);
    await expect(way(root, "Back to your answer")).toBeVisible();
    await root.getByRole("link", { name: /^Version \d$/ }).click();
    await expect(title(root)).toHaveText("Return window");
    await expect(root.getByText(/^(Earlier|Newer) version, /)).toBeVisible();
    await way(root, "Back to your answer").click();
    await expect(root.getByRole("group", { name: /^Answer to/ })).toBeVisible();
  });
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

test.describe("the kind of disagreement (docs/specs/c2-conflict-badge.md)", () => {
  const TAGS = /^(Real conflict|May be out of date|Both may be right)$/;
  const READINGS = {
    "sources-disagree": ["Real conflict", "Both sources are current, and they can't both be right."],
    "may-be-out-of-date": ["May be out of date", "One of these sources looks out of date."],
    "both-may-be-right": ["Both may be right", "They seem to cover different cases."],
    "conflict-and-needs-review": ["Real conflict", "Both sources are current, and they can't both be right."],
  };

  // Promise: the tag never says which source is right. The whole notice is pinned, so no word can be added to it.
  for (const [state, [tag, means]] of Object.entries(READINGS)) {
    test(`${state}: one tag in the notice, what it means, and that nobody has settled it`, async ({ open }) => {
      const root = await open(state);
      await expect(root.getByText(TAGS)).toHaveCount(1);
      // Inside the notice's own status region, so a screen reader reads the tag with it.
      const notice = root.getByRole("status").filter({ hasText: "Another source disagrees" });
      const said = (await notice.innerText()).replace(/\s+/g, " ").trim();
      expect(said).toBe(`Another source disagrees Refund timing: 10 business days vs 5 days ${tag} ${means} This is Canon's reading. A person hasn't settled it.`);
    });
  }

  test("settled by a person: says so in place of the warning, and links to the answer", async ({ open }) => {
    const root = await open("settled");
    await expect(root.getByText("Another source disagrees")).toHaveCount(0);
    await expect(root.getByText(TAGS)).toHaveCount(0);
    await expect(root.getByText("Settled by a person")).toBeVisible();
    await expect(root.getByText("The documents still disagree. Canon quotes the person's answer on this.")).toBeVisible();
    await expect(root.getByRole("link", { name: "Read the person's answer" })).toHaveAttribute("href", /refund-timing-answer/);
    const own = await open("settled-answer");
    await expect(own.getByText("Answered by a person")).toBeVisible();
    await expect(own.getByText("This is the person's answer, and Canon quotes it on this. The documents still disagree.")).toBeVisible();
    await expect(own.getByRole("link", { name: "Read the person's answer" })).toHaveCount(0);
  });

  test("a clause with no conflict has no tag, and a review warning keeps its own notice", async ({ open }) => {
    for (const state of ["default", "replaced-rule", "needs-review-unverified"]) {
      await expect((await open(state)).getByText(TAGS), state).toHaveCount(0);
    }
    await expect((await open("conflict-and-needs-review")).getByText("This clause needs review")).toBeVisible();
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
  test("each quote is named by its clause's real title and version, and links to its page", async ({ page, open }) => {
    await page.setViewportSize(PHONE);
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
    // Below 66rem the quote opens the page, and the side nav is behind the menu button.
    await page.setViewportSize({ width: 800, height: 900 });
    const root = await open("answer-on-the-ask-page");
    await quoteLink(root).click();
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("link", { name: "Ask", exact: true }).click();
    await expect(root.getByRole("group", { name: /^Answer to/ })).toBeVisible();
    // It is the answer as it first came: its sources are closed.
    await expect(sourcesLine(root)).toHaveAttribute("aria-expanded", "false");
    await expect(root.locator("a:focus")).toHaveCount(0);
    expect(await scrolled(page)).toBe(0);
  });
});

test("from a shared link there is no answer to go back to, so it offers Ask a question", async ({ open }) => {
  const root = await open("opened-from-shared-link");
  await expect(way(root, "Ask a question")).toHaveAttribute("href", "/halden-goods/ask");
  await expect(way(root, "Back to your answer")).toHaveCount(0);
});
