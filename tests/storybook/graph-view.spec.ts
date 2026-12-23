/**
 * The Graph view (docs/specs/s3c-graph-table.md), inside the real app shell, on the built Storybook. Run with
 * `npm run test:storybook -- tests/storybook/graph-view.spec.ts`. Both promises' `Kept when:` answers are
 * asserted here word for word. The stories' own links stand in for the router.
 */
import { expect, type Locator } from "@playwright/test";
import { test as base } from "./fixtures.ts";

const PHONE = { width: 375, height: 667 };
/** The narrowest width that gets the table, and the narrowest that gets the column beside it. */
const LEAST = { width: 672, height: 800 };
const COLUMN = { width: 1200, height: 800 };
const DESKTOP = { width: 1280, height: 800 };
const STATES = [
  "default", "selected", "longest-string", "shortest-content", "one-item", "nothing-related",
  "sources-disagree", "rule-from-elsewhere", "loading", "empty", "cant-load",
];
const RULES = [
  "Damaged or wrong items", "Exchanges", "What can be returned", "What can't be returned", "Return shipping fee",
  "Return window for orders delivered before March 1, 2026", "Return window",
];
const LONG = RULES[5]!;
const OLD_SOURCE = "Returns Policy (effective June 1, 2025)";
const SOURCE = "Returns Policy (effective March 1, 2026)";
const QUOTE = "Items may be returned within 14 days of delivery for a refund to your original payment method.";
const HINT = "Press a rule to read its exact words and see its links.";
const MESSAGE = "View this from a larger screen";
const LEGEND = ["Quoted word for word from this source", "Related. Canon made this link, no quote says it"];

const test = base.extend<{ open: (state: string) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    // A play function that throws is logged and the story still finishes, so read the log.
    const errors: string[] = [];
    page.on("console", (message) => message.type() === "error" && !/^Failed to load resource/.test(message.text()) && errors.push(message.text()));
    await use(async (state) => {
      await openStory(`wiki-graph-view--${state}`);
      return page.locator("#storybook-root");
    });
    expect(errors, "errors in the console").toEqual([]);
  },
});

const table = (root: Locator) => root.getByRole("table", { name: "Where each rule comes from" });
const rule = (root: Locator, name: string) => table(root).getByRole("button", { name, exact: true });
const row = (root: Locator, name: string) => table(root).locator("tbody tr").filter({ has: root.page().locator(`button[data-name="${name}"]`) });
const column = (root: Locator) => root.getByRole("complementary", { name: "The rule's words and links" });
const list = (root: Locator) => root.locator(".cds--contained-list");
const rows = (root: Locator) => list(root).locator("li");
const marks = (of: Locator) => of.getByRole("img").evaluateAll((icons) => icons.map((icon) => icon.getAttribute("aria-label")));
const box = async (of: Locator) => (await of.boundingBox())!;

test("from 672px a table: a row for each rule in today's order, a column for each source and related page", async ({ page, open }) => {
  for (const viewport of [LEAST, DESKTOP]) {
    await page.setViewportSize(viewport);
    const root = await open("default");
    await expect(table(root).getByRole("rowheader")).toHaveText(RULES);
    await expect(table(root).getByRole("columnheader")).toHaveText(["Rule", "Quoted from", "Related to", OLD_SOURCE, SOURCE, "Getting money back"]);
    await expect(root.locator("path[data-link], [data-page]")).toHaveCount(0);
    await expect(root.getByRole("heading", { level: 1 })).toHaveText("How Returns is built");
    await expect(root.getByText("Last updated March 1, 2026.", { exact: true })).toBeVisible();
  }
});

test("the legend says what each mark means, and with nothing related the column and its entry are gone", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("default");
  await expect(root.getByRole("listitem").filter({ hasText: /^ *Quoted word|^ *Related\./ })).toHaveText(LEGEND);
  // The legend's own icons are decoration: its words say what they mean.
  await expect(root.getByRole("listitem").filter({ hasText: /^ *Quoted word|^ *Related\./ }).getByRole("img")).toHaveCount(0);
  for (const state of ["nothing-related", "sources-disagree", "one-item"]) {
    const bare = await open(state);
    await expect(table(bare).getByRole("columnheader", { name: "Quoted from" })).toBeVisible();
    await expect(table(bare).getByRole("columnheader", { name: "Related to" })).toHaveCount(0);
    await expect(bare.getByText(LEGEND[0]!)).toBeVisible();
    await expect(bare.getByText(LEGEND[1]!)).toHaveCount(0);
  }
  await expect(table(await open("one-item")).getByRole("rowheader")).toHaveCount(1);
});

test("a screen reader hears Quoted or Related for each mark, for topics and for rules of another policy", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("default");
  expect(await marks(row(root, "Damaged or wrong items"))).toEqual(["Quoted", "Quoted", "Related"]);
  expect(await marks(row(root, "Exchanges"))).toEqual(["Quoted"]);
  expect(await marks(row(root, "Return window"))).toEqual(["Quoted", "Related"]);

  const elsewhere = await open("rule-from-elsewhere");
  await expect(table(elsewhere).getByRole("columnheader", { name: "Incident severity levels" })).toBeVisible();
  expect(await marks(row(elsewhere, "Reporting a security issue"))).toEqual(["Quoted", "Related"]);
});

test("a rule whose sources contradict each other says so under its name", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("sources-disagree");
  await expect(table(root).getByRole("rowheader")).toHaveCount(2);
  for (const header of await table(root).getByRole("rowheader").all()) {
    await expect(header).toContainText("Sources disagree");
    expect((await box(header.getByText("Sources disagree"))).y).toBeGreaterThan((await box(header.getByRole("button"))).y);
  }
  await expect(table(await open("default")).getByText("Sources disagree")).toHaveCount(0);
});

test("a disagreement a person settled says that instead", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  // The two documents' rules, and the person's answer.
  const headers = table(await open("settled")).getByRole("rowheader");
  await expect(headers).toHaveCount(3);
  for (const header of await headers.all()) await expect(header).toContainText("Settled by a person");
  await expect(headers.getByText("Sources disagree")).toHaveCount(0);
});

test("let's us see the language of the selected node: a pressed rule shows its exact words, its link and its links", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("default");
  await rule(root, "Return window").click();
  await expect(column(root).locator("figure blockquote")).toHaveText("Items may be returned within 14 days of delivery for a refund to your original payment method.");
  await expect(column(root).locator("figure")).toContainText("Quoted from source");
  await expect(column(root).getByRole("heading", { level: 2, name: "Return window", exact: true })).toBeVisible();
  await expect(column(root).getByRole("link", { name: "Open this rule" })).toBeVisible();
  await expect(rule(root, "Return window")).toHaveAttribute("aria-pressed", "true");
  await expect(row(root, "Return window")).toHaveClass(/cds--data-table--selected/);
  await expect(table(root).locator(".cds--data-table--selected")).toHaveCount(1);
});

test("this design clearly points to its source: the column and the rule's links say Quoted from, and the rest are Canon's", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("default");
  await expect(table(root).getByRole("columnheader", { name: "Quoted from" })).toHaveText("Quoted from");
  await rule(root, "Return window").click();
  const quoted = rows(root).filter({ hasText: "Quoted from" });
  await expect(quoted).toHaveCount(1);
  await expect(quoted).toContainText(SOURCE);
  await expect(quoted).toContainText("Backed by a quote");
  for (const [kind, name] of [["Part of", "Returns"], ["Replaces", "Return window, version 1"], ["Tied together by Canon", "Getting money back"], ["Named in the plain words", LONG]]) {
    await expect(rows(root).filter({ hasText: kind! })).toContainText(name!);
    await expect(rows(root).filter({ hasText: kind! })).toContainText("Canon's link");
  }
  await expect(rows(root)).toHaveCount(5);
  await expect(list(root).getByText("Backed by a quote")).toHaveCount(1);
  // A link between two rules is named for the end it is read from.
  await rule(root, LONG).click();
  await expect(rows(root).filter({ hasText: "Named by" })).toContainText("Return window");
  await expect(rows(root).filter({ hasText: "Named in the plain words" })).toHaveCount(0);
});

test("a press by keyboard or anywhere on the row toggles once, says name, links and quote, and keeps the focus", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("default");
  const button = rule(root, "Return window");
  const said = page.getByRole("status").filter({ hasText: `Return window, 5 links. ${QUOTE}` });
  for (const key of ["Enter", "Space"]) {
    await button.press(key);
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(button).toBeFocused();
    await expect(said).toBeAttached();
    await button.press(key);
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await expect(button).toBeFocused();
    await expect(column(root)).toHaveText(HINT);
  }
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(button).toBeFocused();
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "false");
  // The row's last cell, well away from the name.
  await row(root, "Return window").locator("td").last().click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await row(root, "Return window").locator("td").last().click();
  await expect(button).toHaveAttribute("aria-pressed", "false");
});

test("only rules can be pressed, and changing policy clears the column, with the focus on the switch", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("default");
  await expect(table(root).getByRole("button")).toHaveText(RULES);
  await expect(table(root).locator("thead button, thead a, tbody a")).toHaveCount(0);
  await table(root).getByRole("columnheader", { name: SOURCE }).click();
  await expect(column(root)).toHaveText(HINT);
  await rule(root, "Return window").click();
  await rule(root, "Exchanges").click();
  await expect(column(root).getByRole("heading", { level: 2 }).first()).toHaveText("Exchanges");
  await expect(table(root).locator("[aria-pressed=true]")).toHaveCount(1);
  const policy = root.getByRole("combobox", { name: "Policy" });
  await policy.focus();
  await policy.selectOption("Warranty");
  await expect(root.getByRole("heading", { level: 1 })).toHaveText("How Warranty is built");
  await expect(column(root)).toHaveText(HINT);
  await expect(policy).toBeFocused();
  await root.getByRole("link", { name: "Back to the Wiki" }).click();
  await expect(root.getByRole("heading", { level: 2, name: "Warranty" })).toBeVisible();
});

test("from 1200px the column is on the right and a press never moves the table; below it, it sits under the table", async ({ page, open }) => {
  for (const viewport of [COLUMN, DESKTOP]) {
    await page.setViewportSize(viewport);
    const root = await open("default");
    await expect(column(root)).toHaveText(HINT);
    const before = await box(table(root));
    const at = await box(column(root));
    expect(at.x + at.width, `right edge at ${viewport.width}`).toBe(viewport.width);
    expect(at.width).toBe(320);
    expect(before.x + before.width).toBeLessThan(at.x);
    await rule(root, LONG).click();
    expect(await box(table(root))).toEqual(before);
    expect(await box(column(root))).toEqual(at);
  }
  for (const viewport of [LEAST, { width: 1199, height: 800 }]) {
    await page.setViewportSize(viewport);
    const root = await open("selected");
    const under = await box(table(root));
    expect((await box(column(root))).y, `under the table at ${viewport.width}`).toBeGreaterThanOrEqual(under.y + under.height);
  }
});

test("pressing a rule, the longest title too, leaves every row as tall and the table where it was", async ({ page, open }) => {
  for (const viewport of [LEAST, COLUMN, DESKTOP]) {
    await page.setViewportSize(viewport);
    const root = await open("default");
    const heights = () => table(root).locator("tr").evaluateAll((all) => all.map((each) => each.getBoundingClientRect().height));
    const [rowsBefore, tableBefore] = [await heights(), await box(table(root))];
    for (const name of [LONG, "What can't be returned", "Return window"]) {
      await rule(root, name).click();
      expect(await heights(), `${name} at ${viewport.width}`).toEqual(rowsBefore);
      expect(await box(table(root))).toEqual(tableBefore);
    }
  }
});

test("no word in the table breaks inside itself, at the least room for it and beside the column", async ({ page, open }) => {
  for (const viewport of [LEAST, COLUMN]) {
    await page.setViewportSize(viewport);
    for (const state of ["default", "selected", "sources-disagree", "rule-from-elsewhere", "shortest-content"]) {
      const root = await open(state);
      const broken = await table(root).evaluate((el) => {
        const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        const found: string[] = [];
        for (let node = walk.nextNode(); node; node = walk.nextNode()) {
          for (const word of node.textContent!.matchAll(/[\p{L}\p{N}']+/gu)) {
            const range = document.createRange();
            range.setStart(node, word.index);
            range.setEnd(node, word.index + word[0].length);
            if (range.getClientRects().length > 1) found.push(word[0]);
          }
        }
        return found;
      });
      expect(broken, `${state} at ${viewport.width}`).toEqual([]);
      const room = await table(root).evaluate((el) => el.getBoundingClientRect().right - el.closest(".cds--data-table-content")!.getBoundingClientRect().right);
      expect(room, `${state} fits at ${viewport.width}`).toBeLessThanOrEqual(0.5);
    }
  }
});

test("a column too long for the screen scrolls on its own, and the keyboard reaches all of it", async ({ page, open }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  const root = await open("default");
  await expect(column(root)).not.toHaveAttribute("tabindex");
  await rule(root, "Return window").click();
  await expect(column(root)).toHaveAttribute("tabindex", "0");
  // After the last rule comes the column itself, so it can be scrolled with no link of its own in view.
  await rule(root, "Return window").press("Tab");
  await expect(column(root)).toBeFocused();
  expect(await column(root).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
  const scrolled = () => column(root).evaluate((el) => el.scrollTop);
  const pageAt = await page.evaluate(() => scrollY);
  await page.keyboard.press("End");
  await expect.poll(() => column(root).evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThanOrEqual(1);
  await expect(rows(root).last()).toBeInViewport();
  expect(await page.evaluate(() => scrollY), "the page stays").toBe(pageAt);
  // Another rule starts at its top.
  await rule(root, LONG).click();
  await expect.poll(scrolled).toBe(0);

  // Under the table it is part of the page, and no stop of its own.
  await page.setViewportSize(LEAST);
  await expect(column(root)).not.toHaveAttribute("tabindex");
});

test("the keyboard goes from the switch through the rules in order, with the focus ring on each", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("default");
  await root.getByRole("combobox", { name: "Policy" }).focus();
  for (const name of RULES) {
    await page.keyboard.press("Tab");
    await expect(rule(root, name)).toBeFocused();
    const { ring, token } = await rule(root, name).evaluate((el) => {
      const probe = el.appendChild(document.createElement("i"));
      probe.style.color = "var(--canon-color-focus)";
      const token = getComputedStyle(probe).color;
      probe.remove();
      return { ring: `${getComputedStyle(el).outlineStyle} ${getComputedStyle(el).outlineColor}`, token };
    });
    expect(ring).toBe(`solid ${token}`);
  }
});

test("Open this rule, and a rule in the list of links, open the rule's page, which has Back to the Wiki", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  let root = await open("selected");
  await column(root).getByRole("link", { name: "Open this rule" }).click();
  await expect(root.getByRole("heading", { level: 1, name: "Return window" })).toBeVisible();
  await expect(root.getByRole("link", { name: "Back to the Wiki" })).toBeVisible();

  root = await open("selected");
  await list(root).getByRole("link", { name: LONG }).click();
  await expect(root.getByRole("heading", { level: 1, name: LONG })).toBeVisible();
  await expect(root.getByRole("link", { name: "Back to the Wiki" })).toBeVisible();
});

test("while loading, the room of the title, the lines above the table, the table and the column is held", async ({ page, open }) => {
  for (const viewport of [LEAST, COLUMN, DESKTOP]) {
    await page.setViewportSize(viewport);
    const loading = await open("loading");
    await expect(loading.getByRole("status").filter({ hasText: "Loading the table" })).toBeAttached();
    await expect(table(loading)).toHaveCount(0);
    const placeholder = loading.locator("[data-loading] .cds--skeleton__placeholder");
    await expect(placeholder).toBeVisible();
    await expect(loading.locator("[data-loading] .cds--skeleton__text").first()).toBeVisible();
    const held = { title: await box(loading.getByRole("heading", { level: 1 })), table: await box(placeholder) };

    const root = await open("default");
    const title = await box(root.getByRole("heading", { level: 1 }));
    expect([title.x, title.y], `title at ${viewport.width}`).toEqual([held.title.x, held.title.y]);
    const drawn = await box(table(root));
    expect(Math.abs(drawn.y - held.table.y), `table's top at ${viewport.width}`).toBeLessThanOrEqual(1);
    expect(drawn.x).toBe(held.table.x);
  }
});

test("a failure, with Try again, and a company with no rules show no table and no column", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const failed = await open("cant-load");
  await expect(failed.getByText("The table didn't load", { exact: true })).toBeVisible();
  await expect(failed.getByRole("table")).toHaveCount(0);
  await expect(column(failed)).toHaveCount(0);
  await expect(failed.locator(".cds--skeleton__placeholder, .cds--skeleton__text")).toHaveCount(0);
  const at = await box(failed.getByRole("heading", { level: 1 }));
  await failed.getByRole("button", { name: "Try again" }).press("Enter");
  const title = failed.getByRole("heading", { level: 1, name: /is built$/ });
  await expect(title).toBeFocused();
  expect((await box(title)).y).toBe(at.y);

  const empty = await open("empty");
  await expect(empty.getByText("No rule is in force for Halden Goods today, so there is nothing to browse.")).toBeVisible();
  await expect(empty.getByRole("table")).toHaveCount(0);
  await expect(column(empty)).toHaveCount(0);
});

test("below 42rem a shared link gets one message and the way back, and nothing else of the page", async ({ page, open }) => {
  for (const width of [320, 671]) {
    await page.setViewportSize({ width, height: 667 });
    const root = await open("default");
    await expect(root.getByRole("heading")).toHaveText([MESSAGE]);
    await expect(root.getByText("Open it on a desktop or laptop to see how Returns is built.")).toBeVisible();
    await expect(root.getByRole("combobox", { name: "Policy" })).toHaveCount(0);
    await expect(root.locator("table, aside, .cds--tag")).toHaveCount(0);
    await expect(root.getByText("Canon's link")).toHaveCount(0);
    const back = root.getByRole("link", { name: "Back to the Wiki" });
    expect((await back.boundingBox())!.y).toBeLessThan((await root.getByRole("heading").boundingBox())!.y);
    await back.click();
    await expect(root.getByRole("heading", { level: 2, name: "Returns" })).toBeVisible();
  }
});

test("on a phone no table is held while loading, and Try again leaves the focus on the message's title", async ({ page, open }) => {
  await page.setViewportSize(PHONE);
  const loading = await open("loading");
  await expect(loading.getByRole("status").filter({ hasText: "Loading the table" })).toBeAttached();
  await expect(loading.locator("[data-loading]")).toBeHidden();

  const failed = await open("cant-load");
  await failed.getByRole("button", { name: "Try again" }).press("Enter");
  await expect(failed.getByRole("heading", { level: 1, name: MESSAGE })).toBeFocused();
});

test("the browser's Back from the Graph view opens the Wiki on the policy last seen there", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("from-the-wiki");
  await root.getByRole("navigation", { name: "Policies" }).getByRole("button", { name: "Warranty" }).click();
  await root.getByRole("link", { name: "See how it's built" }).click();
  await expect(root.getByRole("heading", { level: 1 })).toHaveText("How Warranty is built");
  await page.goBack();
  await expect(root.getByRole("heading", { level: 2, name: "Warranty" })).toBeVisible();
  // A policy pressed on the Wiki since then is the one last seen, also after opening one of its rules.
  await root.getByRole("navigation", { name: "Policies" }).getByRole("button", { name: "Privacy" }).click();
  await root.getByRole("link", { name: "Cookies" }).click();
  await expect(root.getByRole("heading", { level: 1 })).toContainText("Cookies");
  await page.goBack();
  await expect(root.getByRole("heading", { level: 2, name: "Privacy" })).toBeVisible();
});

test("the list of links' heading has the same room above and below", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("selected");
  const { above, below } = await root.locator(".cds--contained-list__header").evaluate((header) => {
    const words = document.createRange();
    words.selectNodeContents(header);
    const [box, text] = [header.getBoundingClientRect(), words.getBoundingClientRect()];
    return { above: text.top - box.top, below: box.bottom - text.bottom };
  });
  expect(Math.abs(above - below)).toBeLessThanOrEqual(1);
  expect(below).toBeGreaterThanOrEqual(8);
});

test("the chosen policy on the Wiki has a link to its Graph view, and on a phone a line in its place", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  let root = await open("from-the-wiki");
  const how = root.getByRole("link", { name: "See how it's built" });
  expect((await how.boundingBox())!.height).toBeGreaterThanOrEqual(24);
  await how.click();
  await expect(root.getByRole("heading", { level: 1 })).toHaveText("How Returns is built");

  await page.setViewportSize(PHONE);
  root = await open("from-the-wiki");
  await expect(root.getByText("See how it's built on a desktop or laptop.")).toBeVisible();
  await expect(root.getByRole("link", { name: "See how it's built" })).toHaveCount(0);
});

test("no state scrolls sideways, down to 320px", async ({ page, open }) => {
  test.setTimeout(STATES.length * 15_000);
  for (const width of [320, 672, 1200]) {
    await page.setViewportSize({ width, height: 640 });
    for (const state of STATES) {
      await open(state);
      expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), `${state} at ${width}`).toBeLessThanOrEqual(width);
    }
  }
});
