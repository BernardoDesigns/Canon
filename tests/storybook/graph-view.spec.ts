/**
 * The Graph view (docs/specs/s3-graph-view.md), inside the real app shell, on the built Storybook. Run with
 * `npm run test:storybook -- tests/storybook/graph-view.spec.ts`. The promise's `Kept when:` answer is asserted
 * here word for word. The stories' own links stand in for the router.
 */
import { expect, type Locator } from "@playwright/test";
import { test as base } from "./fixtures.ts";

const PHONE = { width: 375, height: 667 };
const DESKTOP = { width: 1280, height: 800 };
const STATES = [
  "default", "selected", "longest-string", "shortest-content", "least-room", "many-items", "no-links-of-its-own",
  "rules-linked", "rule-from-elsewhere", "loading", "empty", "cant-load",
];
const LONG = "Return window for orders delivered before March 1, 2026";
const SOURCE = "Returns Policy (effective March 1, 2026)";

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

const node = (root: Locator, name: string) => root.getByRole("button", { name, exact: true });
const lane = (root: Locator, name: string) => root.getByRole("region", { name, exact: true });
const list = (root: Locator) => root.locator(".cds--contained-list");
const rows = (root: Locator) => list(root).locator("li");

test("this design clearly points to its source: a rule's links say the document it is quoted from, and which are Canon's", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("default");
  await expect(root.getByText("Quoted from")).toHaveCount(0);
  await node(root, "Return window").click();
  const quoted = rows(root).filter({ hasText: "Quoted from" });
  await expect(quoted).toHaveCount(1);
  await expect(quoted).toContainText(SOURCE);
  await expect(quoted).toContainText("Backed by a quote");
  for (const [kind, name] of [["Tied together by Canon", "Getting money back"], ["Named in the plain words", LONG]]) {
    await expect(rows(root).filter({ hasText: kind! })).toContainText(name!);
    await expect(rows(root).filter({ hasText: kind! })).toContainText("Canon's link");
  }
  await expect(rows(root).filter({ hasText: "Replaces" })).toContainText("Return window, version 1");
  await expect(rows(root)).toHaveCount(5);
});

test("four lanes read left to right from 42rem up, under a legend that says which line is which", async ({ page, open }) => {
  for (const width of [672, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const root = await open("default");
    await expect(root.getByRole("heading", { level: 2 })).toHaveText(["Sources", "Rules", "Policy", "Canon's links"]);
    const lefts = await Promise.all(["Sources", "Rules", "Policy", "Canon's links"].map(async (name) => (await lane(root, name).boundingBox())!.x));
    expect([...lefts].sort((a, b) => a - b), `at ${width}`).toEqual(lefts);
    await expect(root.getByText("Backed by a quote, solid")).toBeVisible();
    await expect(root.getByText("Canon's link, dashed")).toBeVisible();
    const dashes = (kind: string) => root.locator(`path[data-link="${kind}"]`).first().evaluate((path) => getComputedStyle(path).strokeDasharray);
    for (const kind of ["Quoted from", "Part of"]) expect(await dashes(kind), kind).toBe("none");
    for (const kind of ["Tied together by Canon", "Named in the plain words"]) expect(await dashes(kind), kind).not.toBe("none");
    // Seven rules, two sources quoted by 2 and 5 of them and more, one policy, one topic, one rule named.
    await expect(root.locator("path[data-link='Part of']")).toHaveCount(7);
    await expect(root.locator("path[data-link='Named in the plain words']")).toHaveCount(1);
  }
});

test("pressing a page draws its links strong, dims the rest, says its number of links, and pressing again clears it", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("default");
  const policy = node(root, "Returns");
  await policy.press("Enter");
  await expect(policy).toHaveAttribute("aria-pressed", "true");
  await expect(policy).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "Returns, 7 links" })).toBeAttached();
  const color = (name: string) => node(root, name).evaluate((button) => getComputedStyle(button).color);
  expect(await color("Getting money back")).not.toBe(await color(LONG));
  const widths = (kind: string) => root.locator(`path[data-link="${kind}"]`).first().evaluate((path) => getComputedStyle(path).strokeWidth);
  expect(await widths("Part of")).not.toBe(await widths("Quoted from"));
  await policy.press("Enter");
  await expect(list(root)).toHaveCount(0);
  await expect(policy).toHaveAttribute("aria-pressed", "false");
  await expect(policy).toBeFocused();
});

test("a rule in the list of links opens its clause page", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("default");
  await node(root, SOURCE).click();
  await list(root).getByRole("link", { name: LONG }).click();
  await expect(root.getByRole("heading", { level: 1, name: LONG })).toBeVisible();
  await expect(root.getByRole("link", { name: "Back to the Wiki" })).toBeVisible();
});

test("the keyboard reaches every page in lane order", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("default");
  const buttons = root.locator("[data-page]");
  const names = await buttons.allTextContents();
  expect(names.slice(0, 2).every((name) => name.startsWith("Returns Policy"))).toBe(true);
  expect(names.slice(-2)).toEqual(["Returns", "Getting money back"]);
  await buttons.first().focus();
  for (let i = 1; i < names.length; i++) {
    await page.keyboard.press("Tab");
    await expect(buttons.nth(i)).toBeFocused();
  }
});

test("a policy where Canon made no links says so, and one that only joins rules does not", async ({ page, open }) => {
  for (const size of [PHONE, DESKTOP]) {
    await page.setViewportSize(size);
    await expect((await open("no-links-of-its-own")).getByText("Canon made no links of its own here")).toBeVisible();
    await expect((await open("rules-linked")).getByText("Canon made no links of its own here")).toHaveCount(0);
  }
  await expect(lane(await open("rules-linked"), "Canon's links")).toContainText("Canon's links here join one rule to another");
  await expect(lane(await open("rule-from-elsewhere"), "Canon's links").getByRole("button")).toHaveText(["Incident severity levels"]);
});

test("on a phone there is one row per rule, its sources above and its tagged policy and Canon's links below", async ({ page, open }) => {
  await page.setViewportSize(PHONE);
  const root = await open("default");
  // A row's own rule is its direct child; other rows name this rule too, as one Canon links them with.
  const row = root.locator("li:has(> button[data-page$='returns-window@v2'])");
  await expect(root.locator("ul > li").filter({ has: page.locator("button") })).toHaveCount(7);
  await expect(row.getByRole("button")).toHaveText([SOURCE, "Return window", "Returns", "Getting money back", LONG]);
  await expect(row.getByText("Backed by a quote")).toHaveCount(2);
  await expect(row.getByText("Canon's link")).toHaveCount(2);
  await node(row, "Return window").press("Enter");
  await expect(row.locator(".cds--contained-list li").filter({ hasText: "Quoted from" })).toContainText(SOURCE);
  await node(row, "Return window").press("Enter");
  await expect(list(root)).toHaveCount(0);
  await expect(node(row, "Return window")).toBeFocused();
});

test("the switch changes policy, and Back to the Wiki returns to that policy", async ({ page, open }) => {
  for (const size of [PHONE, DESKTOP]) {
    await page.setViewportSize(size);
    const root = await open("default");
    await node(root, "Return window").first().click();
    await root.getByRole("combobox", { name: "Policy" }).selectOption("Warranty");
    await expect(root.getByRole("heading", { level: 1 })).toHaveText("How Warranty is built");
    await expect(list(root)).toHaveCount(0);
    await root.getByRole("link", { name: "Back to the Wiki" }).click();
    await expect(root.getByRole("heading", { level: 2, name: "Warranty" })).toBeVisible();
  }
});

test("the chosen policy on the Wiki has a link to its lanes", async ({ page, open }) => {
  for (const size of [PHONE, DESKTOP]) {
    await page.setViewportSize(size);
    const root = await open("from-the-wiki");
    const how = root.getByRole("link", { name: "See how it's built" });
    expect((await how.boundingBox())!.height).toBeGreaterThanOrEqual(24);
    await how.click();
    await expect(root.getByRole("heading", { level: 1 })).toHaveText("How Returns is built");
  }
});

test("loading, a failure with Try again, and a company with no rules", async ({ open }) => {
  const loading = await open("loading");
  await expect(loading.locator("[data-loading] .cds--skeleton__placeholder").first()).toBeVisible();
  await expect(loading.getByRole("status").filter({ hasText: "Loading the lanes" })).toBeAttached();

  const failed = await open("cant-load");
  await expect(failed.getByText("The lanes didn't load", { exact: true })).toBeVisible();
  await failed.getByRole("button", { name: "Try again" }).press("Enter");
  await expect(failed.getByRole("heading", { level: 1, name: /is built$/ })).toBeFocused();

  const empty = await open("empty");
  await expect(empty.getByText("No rule is in force for Halden Goods today, so there is nothing to browse.")).toBeVisible();
});

test("on a phone the switch's text is 16px, so that iOS doesn't zoom", async ({ page, open }) => {
  await page.setViewportSize(PHONE);
  await expect((await open("default")).getByRole("combobox", { name: "Policy" })).toHaveCSS("font-size", "16px");
});

test("no state scrolls sideways, down to 320px", async ({ page, open }) => {
  test.setTimeout(STATES.length * 10_000);
  for (const width of [320, 672]) {
    await page.setViewportSize({ width, height: 640 });
    for (const state of STATES) {
      await open(state);
      expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), `${state} at ${width}`).toBeLessThanOrEqual(width);
    }
  }
});
