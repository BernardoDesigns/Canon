/**
 * The finished read-only demo, started as Vercel starts it: no secrets, and no right
 * to write to disk (docs/specs/demo-link.md). Pages load their content in the
 * browser, so a real one opens them.
 */
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";

const ROOT = path.resolve(import.meta.dirname, "../..");
const PORT = 3210;
const URL = `http://localhost:${PORT}`;
/** Root can write anywhere, so under root (a cloud copy) the demo runs as nobody. On GitHub the folder is made read-only first. */
const as = process.getuid?.() === 0 ? { uid: 65534, gid: 65534 } : {};

const COMPANIES = [
  { id: "halden-goods", question: "How many days do I have to return something?", rule: "returns-window@v2" },
  { id: "brightwater-labs", question: "How many PTO days do I get a year?", rule: "core-hours@v1" },
];

let server: ChildProcess;
let log = "";

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const touched = spawnSync("touch", [path.join(ROOT, "hosted-test")], as);
  expect(touched.status, "the demo must not be able to write here: chmod -R a-w .").not.toBe(0);
  // Nothing is passed on from this shell but the path, so no key or secret can be.
  const env = { PATH: process.env.PATH, HOME: "/nonexistent", NODE_ENV: "production", VERCEL: "1", DEMO_MODE: "readonly" } as NodeJS.ProcessEnv;
  server = spawn(process.execPath, [path.join(ROOT, "node_modules/next/dist/bin/next"), "start", "-p", String(PORT)], { cwd: ROOT, env, ...as });
  for (const out of [server.stdout!, server.stderr!]) out.on("data", (d) => (log += d));
  await expect.poll(() => fetch(`${URL}/sign-in`, { redirect: "manual" }).then((r) => r.status, () => 0), { timeout: 30_000 }).toBeGreaterThan(0);
});

test.afterAll(() => {
  server?.kill();
});

let visitor = 0;
/** Opens a page as a new visitor, so the 20 requests a minute never get in the way, and notes every request that fails. */
async function open(page: Page, to: string): Promise<string[]> {
  const failed: string[] = [];
  page.on("response", (r) => r.status() >= 400 && failed.push(`${r.status()} ${r.url()}`));
  page.on("pageerror", (e) => failed.push(String(e)));
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `10.0.0.${++visitor}` });
  await page.goto(URL + to);
  return failed;
}

for (const { id, question, rule } of COMPANIES) {
  test(`${id}: a recorded question shows its answer and the quote`, async ({ page }) => {
    const failed = await open(page, `/${id}/ask`);
    await page.getByRole("button", { name: question }).first().click();
    await page.getByRole("button", { name: /source/ }).first().click();
    await expect(page.getByText(/Quoted from source/).first()).toBeVisible();
    expect(failed).toEqual([]);
  });

  for (const [name, to, text] of [
    ["the Wiki", "wiki", /rules in force/],
    ["the Graph view", "wiki/graph", /Quoted from/],
    ["a rule", `clauses/${rule}`, /Quoted from source/],
    ["Review", "review", /open questions? for/],
    ["Evals", "evals", /test questions for/],
  ] as const) {
    test(`${id}: ${name} shows its content`, async ({ page }) => {
      const failed = await open(page, `/${id}/${to}`);
      await expect(page.getByRole("main")).toContainText(text);
      await page.waitForLoadState("networkidle");
      expect(failed).toEqual([]);
    });
  }
}

test("nobody can sign in, and the pages about it send people on", async ({ page, request }) => {
  for (const to of ["session", "providers", "csrf", "signin", "callback/github"]) expect((await request.get(`${URL}/api/auth/${to}`)).status(), to).toBe(404);
  expect((await request.post(`${URL}/api/auth/signin/github`)).status()).toBe(404);
  for (const to of ["sign-in", "sign-out"]) {
    await open(page, `/${to}?callbackUrl=${encodeURIComponent("/halden-goods/wiki")}`);
    await expect(page).toHaveURL(`${URL}/halden-goods/wiki`);
  }
});

test("the server log has no errors", () => {
  expect(log).toContain("Ready");
  expect(log).not.toMatch(/error|EACCES|EROFS|⨯/i);
});
