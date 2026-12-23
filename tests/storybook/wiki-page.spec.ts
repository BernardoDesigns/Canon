/**
 * The Wiki page (docs/specs/s2b-wiki-page.md), inside the real app shell, on the built Storybook. Run with
 * `npm run test:storybook -- tests/storybook/wiki-page.spec.ts`. The promise's `Kept when:` answer is asserted
 * here word for word. The stories' own links stand in for the router.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { fixtures } from "../../lib/kb/fixtures/index.ts";
import { test as base } from "./fixtures.ts";

const PHONE = { width: 375, height: 667 };
const DESKTOP = { width: 1280, height: 800 };
const STATES = [
  "default", "selected", "longest-string", "shortest-content", "least-room", "searching", "many-items",
  "no-results", "no-results-demo", "needs-review", "loading", "empty", "cant-load", "signed-out",
];

const test = base.extend<{ open: (state: string) => Promise<Locator> }>({
  open: async ({ page, openStory }, use) => {
    // A play function that throws is logged and the story still finishes, so read the log.
    const played: string[] = [];
    page.on("console", (message) => message.type() === "error" && !/^Failed to load resource/.test(message.text()) && played.push(message.text()));
    await use(async (state) => {
      await openStory(`wiki-wiki-page--${state}`);
      expect(played, `the ${state} story's play function`).toEqual([]);
      return page.locator("#storybook-root");
    });
  },
});

const policies = (root: Locator) => root.getByRole("navigation", { name: "Policies" }).getByRole("button");
const policy = (root: Locator, name: string) => policies(root).filter({ hasText: name });
const rules = (root: Locator) => root.locator("section li");
const ruleLinks = (root: Locator) => rules(root).locator("a[href*='/clauses/']");
const search = (root: Locator) => root.getByRole("searchbox");
const back = (root: Locator) => root.getByRole("link", { name: "Back to policies" });
const slugOf = (href: string) => decodeURIComponent(href.split("/clauses/")[1]!);
/** A message a screen reader hears, in whichever status region says it. */
const said = (page: Page, words: string) => expect(page.getByRole("status").filter({ hasText: words })).toBeAttached();

/** What should be listed and flagged, worked out from the wiki's own pages and not from the list the page is given. */
function expected(tenant: string) {
  const { index, answers } = fixtures(tenant);
  const today = new Date().toISOString().slice(0, 10);
  const clauses = index.pages.filter((p) => p.type === "clause" && p.quote);
  const inForce = clauses.filter((c) => c.status !== "draft" && c.effective_from! <= today && (!c.effective_to || today <= c.effective_to));
  // The newest answer that lists a conflict says whether a person has settled it. Their answer carries the mark too.
  const newest = new Map(answers.toSorted((a, b) => a.as_of.localeCompare(b.as_of)).flatMap((e) => e.answer.conflicts).map((c) => [c.id, c]));
  const disputed = new Set([...newest.values()].filter((c) => !c.settled_by).flatMap((c) => c.between));
  const settled = new Set([...newest.values()].flatMap((c) => (c.settled_by ? [...c.between, c.settled_by] : [])));
  const flags = (id: string) => ({
    "Sources disagree": disputed.has(id),
    "Settled by a person": settled.has(id),
    "Changed": clauses.some((o) => o.id.split("@")[0] === id.split("@")[0] && o.version! < clauses.find((c) => c.id === id)!.version!),
    "Needs review": clauses.find((c) => c.id === id)!.status === "needs-review",
  });
  return new Map(inForce.map((c) => [c.id.split("/clauses/")[1]!, flags(c.id)]));
}

test("every rule I'm shown is in force, with its warnings", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  for (const [tenant, state] of [["halden-goods", "default"], ["brightwater-labs", "needs-review"]] as const) {
    const root = await open(state);
    if (state === "needs-review") await search(root).clear();
    const want = expected(tenant);
    const shown: string[] = [];
    await expect(policies(root).first()).toBeVisible();
    for (const button of await policies(root).all()) {
      await button.click();
      for (const rule of await rules(root).all()) {
        const name = slugOf((await rule.locator("a").getAttribute("href"))!);
        shown.push(name);
        const flags = want.get(name);
        expect(flags, `${name} is in force`).toBeTruthy();
        await expect(rule.getByText("Sources disagree", { exact: true }), name).toHaveCount(flags!["Sources disagree"] ? 1 : 0);
        await expect(rule.getByText("Settled by a person", { exact: true }), name).toHaveCount(flags!["Settled by a person"] ? 1 : 0);
        await expect(rule.getByText(/^Changed \w+ \d+, \d{4}$/), name).toHaveCount(flags!.Changed ? 1 : 0);
        await expect(rule.getByText("Needs review", { exact: true }), name).toHaveCount(flags!["Needs review"] ? 1 : 0);
      }
    }
    expect(shown.sort(), tenant).toEqual([...want.keys()].sort());
  }
});

test("opens on the first policy from 42rem up, with the policies on the left", async ({ page, open }) => {
  for (const width of [672, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const root = await open("default");
    await expect(root.getByRole("heading", { level: 2 })).toHaveText("Community guidelines");
    await expect(root.getByText("What Canon knows about Halden Goods: 9 policies, 39 rules in force.")).toBeVisible();
    await expect(policies(root)).toHaveCount(9);
    await expect(back(root)).toHaveCount(0);
    const [nav, pane] = [(await root.getByRole("navigation", { name: "Policies" }).boundingBox())!, (await rules(root).first().boundingBox())!];
    expect(pane.x, `side by side at ${width}`).toBeGreaterThan(nav.x + nav.width);
  }
});

test("a search narrows the counts, marks the words and is announced, with the focus left in the box", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("default");
  await search(root).pressSequentially("refund");
  await expect(search(root)).toBeFocused();
  await said(page, "8 rules match “refund”");
  await expect(policy(root, "Refunds")).toContainText("3 matches");
  await expect(policy(root, "Privacy")).toContainText("no matches");
  await expect(rules(root)).toHaveCount(8);
  for (const rule of await rules(root).all()) await expect(rule.locator("mark").first()).toBeVisible();
  await policy(root, "Refunds").click();
  await expect(rules(root)).toHaveCount(3);
  await policy(root, "Privacy").click();
  await expect(root.getByText("No rule in Privacy mentions “refund”")).toBeVisible();
});

test("a match found only in the quote shows the quote, whole", async ({ open }) => {
  const root = await open("default");
  await search(root).fill("original item");
  const quoted = rules(root).filter({ hasText: "Exchanges" }).locator("figure");
  await expect(quoted).toContainText("Quoted from source");
  await expect(quoted.locator("blockquote mark")).toHaveText("original item");
  // It sits in its own box, as on the clause page, so it doesn't read as more of the plain words.
  await expect(quoted).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
});

test("on a phone, Back to policies is at least 24px tall", async ({ page, open }) => {
  await page.setViewportSize(PHONE);
  const root = await open("longest-string");
  expect((await root.getByRole("link", { name: "Back to policies" }).boundingBox())!.height).toBeGreaterThanOrEqual(24);
});

test("on a phone the policies come first, a policy opens on its own, and the focus goes there and back", async ({ page, open }) => {
  await page.setViewportSize(PHONE);
  const root = await open("default");
  await expect(policies(root)).toHaveCount(9);
  await expect(rules(root)).toHaveCount(0);
  await expect(root.locator("[aria-current='true']")).toHaveCount(0);
  await policy(root, "Warranty").press("Enter");
  await expect(root.getByRole("heading", { level: 2, name: "Warranty" })).toBeFocused();
  await expect(policies(root)).toHaveCount(0);
  await back(root).press("Enter");
  await expect(policy(root, "Warranty")).toBeFocused();
});

for (const [name, size] of [["a phone", PHONE], ["a desktop", DESKTOP]] as const) {
  test(`on ${name} a search highlights the policies with matches, and only those`, async ({ page, open }) => {
    await page.setViewportSize(size);
    const root = await open("searching");
    const lit = root.getByRole("navigation", { name: "Policies" }).locator("li").filter({ has: page.locator("button") });
    await expect(lit).toHaveCount(9);
    const read = () => lit.evaluateAll((items) => items.map((li) => ({ none: li.textContent!.includes("no matches"), color: getComputedStyle(li).backgroundColor })));
    const during = await read();
    expect(during.some(({ none }) => none)).toBe(true);
    expect(during.some(({ none }) => !none)).toBe(true);
    for (const { none, color } of during) expect(color === "rgba(0, 0, 0, 0)").toBe(none);
    await search(root).fill("");
    await expect(lit.first()).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    for (const { color } of await read()) expect(color).toBe("rgba(0, 0, 0, 0)");
  });
}

test("on a phone, no match is said above the list", async ({ page, open }) => {
  await page.setViewportSize(PHONE);
  const root = await open("searching");
  await search(root).fill("lamp");
  const message = root.getByText("No rule mentions “lamp”").first();
  await expect(message).toBeVisible();
  await said(page, "No rule mentions “lamp”");
  expect((await message.boundingBox())!.y).toBeLessThan((await policies(root).first().boundingBox())!.y);
  await expect(root.getByRole("link", { name: "Ask “lamp”" })).toHaveAttribute("href", "/halden-goods/ask");
});

test("loading, a failure with Try again, a sign-in and a company with no rules", async ({ page, open }) => {
  const loading = await open("loading");
  await expect(loading.locator("[data-loading] .cds--skeleton__text").first()).toBeVisible();
  await said(page, "Loading the wiki");

  const failed = await open("cant-load");
  await expect(failed.getByText("The Wiki didn't load", { exact: true })).toBeVisible();
  await failed.getByRole("button", { name: "Try again" }).press("Enter");
  await expect(failed.getByRole("heading", { level: 1, name: "Wiki" })).toBeFocused();
  await expect(policies(failed)).toHaveCount(9);

  const out = await open("signed-out");
  await expect(out.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", /signin\?callbackUrl=%2Fhalden-goods%2Fwiki$/);

  const empty = await open("empty");
  await expect(empty.getByText("No rule is in force for Halden Goods today, so there is nothing to browse.")).toBeVisible();
  await expect(empty.getByRole("searchbox")).toHaveCount(0);
});

test("the clause page's way back says Back to the Wiki", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("longest-string");
  await ruleLinks(root).filter({ hasText: "Return shipping fee" }).click();
  await root.getByRole("link", { name: "Back to the Wiki" }).click();
  await expect(policies(root)).toHaveCount(9);
});

test("in the read-only demo, no match offers the suggested questions and doesn't offer to ask", async ({ open }) => {
  const root = await open("no-results-demo");
  await expect(root.getByRole("link", { name: "See the suggested questions" })).toHaveAttribute("href", "/halden-goods/ask");
  await expect(root.getByRole("link", { name: /^Ask “/ })).toHaveCount(0);
  await expect(root.getByText(/ask Canon the question/)).toHaveCount(0);
});

test("on a phone the search text is 16px, so that iOS doesn't zoom", async ({ page, open }) => {
  await page.setViewportSize(PHONE);
  await expect(search(await open("default"))).toHaveCSS("font-size", "16px");
});

test("every rule's plain words carry the clause page's AI label", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("selected");
  await expect(rules(root)).toHaveCount(3);
  for (const rule of await rules(root).all()) {
    await expect(rule.getByText("In plain words")).toBeVisible();
    await expect(rule.getByRole("button", { name: /How this was made/ })).toBeVisible();
  }
  // Its explanation stays on the screen on a phone.
  await page.setViewportSize(PHONE);
  const phone = await open("longest-string");
  await rules(phone).first().getByRole("button", { name: /How this was made/ }).click();
  const why = phone.getByText("Written by AI from the quote.").filter({ visible: true });
  await expect(why).toBeVisible();
  const box = (await why.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(PHONE.width);
});

test("picking a policy doesn't move the list", async ({ page, open }) => {
  for (const width of [672, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const root = await open("default");
    await expect(policies(root)).toHaveCount(9);
    const heights = () => policies(root).evaluateAll((all) => all.map((button) => button.getBoundingClientRect().height));
    const before = await heights();
    for (const button of await policies(root).all()) {
      await button.click();
      expect(await heights(), `at ${width}`).toEqual(before);
    }
  }
});

test("the skeleton holds the list's place, so nothing drops when it arrives", async ({ page, open }) => {
  for (const size of [PHONE, DESKTOP]) {
    await page.setViewportSize(size);
    const loading = await open("loading");
    const held = (await loading.locator("[data-loading]").boundingBox())!.y;
    const loaded = await open("default");
    const came = (await loaded.getByRole("navigation", { name: "Policies" }).boundingBox())!.y;
    expect(Math.abs(came - held), `at ${size.width}`).toBeLessThanOrEqual(2);
  }
});

test("no state scrolls sideways, down to 320px", async ({ page, open }) => {
  test.setTimeout(STATES.length * 10_000);
  await page.setViewportSize({ width: 320, height: 640 });
  for (const state of STATES) {
    await open(state);
    expect(await page.evaluate(() => document.scrollingElement!.scrollWidth), state).toBeLessThanOrEqual(320);
  }
});

test("a disagreement a person settled says that instead", async ({ page, open }) => {
  await page.setViewportSize(DESKTOP);
  const root = await open("settled");
  await expect(rules(root).getByText("Settled by a person", { exact: true })).toHaveCount(3);
  await expect(rules(root).getByText("Sources disagree")).toHaveCount(0);
});
