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
/** The states that draw lanes. */
const DRAWN = ["default", "many-items", "no-links-of-its-own", "rules-linked", "rule-from-elsewhere"];
const LONG = "Return window for orders delivered before March 1, 2026";
const SOURCE = "Returns Policy (effective March 1, 2026)";
const MESSAGE = "View this from a larger screen";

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

test("this design clearly points to its source: a rule's links say the document it is quoted from, and that the rest are Canon's", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("default");
  await expect(root.getByText("Quoted from")).toHaveCount(0);
  await node(root, "Return window").click();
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
});

test("a link is named for the end it is read from", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("default");
  await node(root, SOURCE).click();
  await expect(rows(root).filter({ hasText: "Quoted in" })).toHaveCount(await rows(root).count());
  await node(root, "Returns").click();
  await expect(rows(root).filter({ hasText: "Includes" })).toHaveCount(7);
  await expect(list(root).getByText("Canon's link")).toHaveCount(7);
  await node(root, LONG).click();
  await expect(rows(root).filter({ hasText: "Named by" })).toContainText("Return window");
  await expect(rows(root).filter({ hasText: "Named in the plain words" })).toHaveCount(0);
});

test("four lanes read left to right from 42rem up, and only a quoted link is solid", async ({ page, open }) => {
  const names = ["Sources", "Rules", "Policy", "Related"];
  for (const width of [672, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const root = await open("default");
    await expect(root.getByRole("heading", { level: 2 })).toHaveText(names);
    const lefts = await Promise.all(names.map(async (name) => (await lane(root, name).boundingBox())!.x));
    expect([...lefts].sort((a, b) => a - b), `at ${width}`).toEqual(lefts);
    await expect(root.getByText("Backed by a quote, solid")).toBeVisible();
    await expect(root.getByText("Canon's link, dashed")).toBeVisible();
    const dashes = (kind: string) => root.locator(`path[data-link="${kind}"]`).first().evaluate((path) => getComputedStyle(path).strokeDasharray);
    expect(await dashes("Quoted from")).toBe("none");
    for (const kind of ["Part of", "Tied together by Canon", "Named in the plain words"]) expect(await dashes(kind), kind).not.toBe("none");
    // Seven rules, one policy, one rule named.
    await expect(root.locator("path[data-link='Part of']")).toHaveCount(7);
    await expect(root.locator("path[data-link='Named in the plain words']")).toHaveCount(1);
  }
});

test("no line runs behind a page it doesn't join", async ({ page, open }) => {
  for (const width of [672, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const state of DRAWN) {
      const root = await open(state);
      await expect(root.locator("path[data-link]").first()).toBeAttached();
      const behind = await root.locator("svg:has(> path[data-link])").evaluate((svg) => {
        const boxes = [...svg.parentElement!.querySelectorAll<HTMLElement>("[data-page]")].map((el) => ({ name: el.textContent, box: el.getBoundingClientRect() }));
        const at = svg.getBoundingClientRect();
        return [...svg.querySelectorAll("path")].flatMap((path) => {
          const length = path.getTotalLength();
          // A line starts and ends on a box's edge, so a point has to be a pixel inside to count.
          return Array.from({ length: 200 }, (_, i) => path.getPointAtLength((length * i) / 199)).flatMap(({ x, y }) =>
            boxes.filter(({ box }) => x + at.left > box.left + 1 && x + at.left < box.right - 1 && y + at.top > box.top + 1 && y + at.top < box.bottom - 1).map(({ name }) => `${path.dataset.link} behind ${name}`),
          );
        });
      });
      expect([...new Set(behind)], `${state} at ${width}`).toEqual([]);
    }
  }
});

test("two links between the same two rules are two lines that can be told apart", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("rules-linked");
  const middles = async () =>
    Promise.all(["Sources disagree", "Named in the plain words"].map((kind) =>
      root.locator(`path[data-link="${kind}"]`).evaluate((path: SVGPathElement) => path.getPointAtLength(path.getTotalLength() / 2).x)));
  await expect(async () => {
    const [disagree, named] = await middles();
    expect(disagree! - named!).toBeGreaterThanOrEqual(8);
  }).toPass();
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

test("a policy with no topic and no rule from elsewhere says so in the Related lane", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  for (const state of ["no-links-of-its-own", "rules-linked"]) await expect(lane(await open(state), "Related")).toContainText("Nothing related here");
  const root = await open("rule-from-elsewhere");
  await expect(lane(root, "Related").getByRole("button")).toHaveText(["Incident severity levels"]);
  await expect(root.getByText("Nothing related here")).toHaveCount(0);
});

test("below 42rem a shared link gets one message and the way back, and nothing else of the page", async ({ page, open }) => {
  for (const width of [320, 671]) {
    await page.setViewportSize({ width, height: 667 });
    const root = await open("default");
    await expect(root.getByRole("heading")).toHaveText([MESSAGE]);
    await expect(root.getByText("Open it on a desktop or laptop to see how Returns is built.")).toBeVisible();
    await expect(root.getByRole("combobox", { name: "Policy" })).toHaveCount(0);
    await expect(root.locator("[data-page], path[data-link], .cds--tag")).toHaveCount(0);
    await expect(root.getByText("Canon's link")).toHaveCount(0);
    const back = root.getByRole("link", { name: "Back to the Wiki" });
    expect((await back.boundingBox())!.y).toBeLessThan((await root.getByRole("heading").boundingBox())!.y);
    await back.click();
    await expect(root.getByRole("heading", { level: 2, name: "Returns" })).toBeVisible();
  }
});

test("on a phone no lanes are held while loading, and Try again leaves the focus on the message's title", async ({ page, open }) => {
  await page.setViewportSize(PHONE);
  const loading = await open("loading");
  await expect(loading.getByRole("status").filter({ hasText: "Loading the lanes" })).toBeAttached();
  await expect(loading.locator("[data-loading]")).toBeHidden();

  const failed = await open("cant-load");
  await failed.getByRole("button", { name: "Try again" }).press("Enter");
  await expect(failed.getByRole("heading", { level: 1, name: MESSAGE })).toBeFocused();
});

test("the switch changes policy, and Back to the Wiki returns to that policy", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("default");
  await node(root, "Return window").click();
  await root.getByRole("combobox", { name: "Policy" }).selectOption("Warranty");
  await expect(root.getByRole("heading", { level: 1 })).toHaveText("How Warranty is built");
  await expect(list(root)).toHaveCount(0);
  await root.getByRole("link", { name: "Back to the Wiki" }).click();
  await expect(root.getByRole("heading", { level: 2, name: "Warranty" })).toBeVisible();
});

test("the browser's Back from the lanes opens the Wiki on the policy last seen there", async ({ page, open }) => {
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

test("the chosen policy on the Wiki has a link to its lanes, and on a phone a line in its place", async ({ page, open }) => {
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

test("loading, a failure with Try again, and a company with no rules", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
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
