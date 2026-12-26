/**
 * The finished demo with live questions on (docs/specs/live-demo.md), started as Vercel starts it. A small server here
 * stands in for both things it calls, the model and the store with the counts, so nothing leaves this computer and
 * nothing is paid for. The keys are made up.
 */
import { type ChildProcess, spawn } from "node:child_process";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";

const ROOT = path.resolve(import.meta.dirname, "../..");
const PORT = 3211;
const URL = `http://localhost:${PORT}`;
const as = process.getuid?.() === 0 ? { uid: 65534, gid: 65534 } : {};
/** The visitors' addresses are from a range kept for examples, so that none is the address of the computer that runs this, which is in the log. */
const VISITOR = "203.0.113.";
const QUESTION = "Could I give a mattress back after a month?";

let server: ChildProcess;
let outside: Server;
let log = "";
/** What the stand-in counts, what it was asked, and whether the store and the model answer. */
const counts = new Map<string, number>();
const prompts: string[] = [];
const works = { store: true, model: true };

/** The first rule it was given, quoted in full. */
function answerTo(prompt: string) {
  const [, clause_id, quote] = /<clause id="([^"]+)"[^>]*>\n(.+)/.exec(prompt)!;
  const text = JSON.stringify({ answer: "Here is what the policy says.", citations: [{ clause_id, quote }], confidence: "high", escalate: false, escalate_reason: null });
  return { id: "m", type: "message", role: "assistant", model: "m", content: [{ type: "text", text }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1000, output_tokens: 100 } };
}
function store([command, key, arg]: [string, string, number?]) {
  if (command === "INCRBY") counts.set(key, (counts.get(key) ?? 0) + arg!);
  return { result: command === "PEXPIREAT" ? 1 : command === "GET" ? (counts.has(key) ? String(counts.get(key)) : null) : counts.get(key) };
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  outside = createServer(async (req, res) => {
    let body = "";
    for await (const part of req) body += part;
    const isStore = req.url === "/pipeline";
    const reply = (status: number, data: unknown) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(data));
    if (isStore) return works.store ? reply(200, (JSON.parse(body) as [string, string, number?][]).map(store)) : reply(500, {});
    if (!works.model) return reply(401, { type: "error", error: { type: "authentication_error", message: "no" } });
    const prompt = (JSON.parse(body) as { messages: { content: string }[] }).messages[0]!.content;
    prompts.push(prompt);
    // Long enough for the step to be seen.
    setTimeout(() => reply(200, answerTo(prompt)), 1500);
  });
  await new Promise<void>((resolve) => outside.listen(0, "127.0.0.1", resolve));
  const elsewhere = `http://127.0.0.1:${(outside.address() as AddressInfo).port}`;
  const env = {
    PATH: process.env.PATH, HOME: "/nonexistent", NODE_ENV: "production", VERCEL: "1", DEMO_MODE: "readonly", DEMO_LIVE: "on",
    ANTHROPIC_API_KEY: "made-up-key", ANTHROPIC_BASE_URL: elsewhere, KV_REST_API_URL: elsewhere, KV_REST_API_TOKEN: "made-up-token",
  } as NodeJS.ProcessEnv;
  server = spawn(process.execPath, [path.join(ROOT, "node_modules/next/dist/bin/next"), "start", "-p", String(PORT)], { cwd: ROOT, env, ...as });
  for (const out of [server.stdout!, server.stderr!]) out.on("data", (d) => (log += d));
  await expect.poll(() => fetch(`${URL}/sign-in`, { redirect: "manual" }).then((r) => r.status, () => 0), { timeout: 30_000 }).toBeGreaterThan(0);
});

test.afterAll(() => {
  server?.kill();
  outside?.close();
});

async function open(page: Page, to: string, visitor: string) {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": visitor });
  await page.goto(URL + to);
  return page.getByRole("main");
}

test("a visitor asks something nobody wrote down before, watches Canon find it, and reads a quote", async ({ page }) => {
  const main = await open(page, "/halden-goods/ask", `${VISITOR}1`);
  await main.getByRole("textbox", { name: "Your question" }).fill(QUESTION);
  await main.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(main.getByRole("heading", { level: 1, name: QUESTION })).toBeVisible();
  await expect(main).toContainText(/Searching \d+ rules/);
  await expect(main).toContainText("Picking the rules that could answer it");
  await expect(main).toContainText(/Reading \d+ rules? and writing an answer/);
  await expect(main.getByRole("list", { name: "Rules Canon picked" }).getByRole("listitem").first()).toBeVisible();
  await main.getByRole("button", { name: /^\d+ (source|quotes from)/ }).click();
  await expect(main.getByText(/Quoted from source/).first()).toBeVisible();
  await expect(main).toContainText(/\d+ rules searched, \d+ read, 1 quoted/);
  expect(prompts).toHaveLength(1);
  expect(prompts[0]).toContain(QUESTION);
  expect([...counts.keys()].join(), "the address itself is never saved").not.toContain(`${VISITOR}1`);
});

test("in the visitor's own company too, once its documents are in", async ({ page }) => {
  let main = await open(page, "/mine/documents", `${VISITOR}2`);
  await main.getByRole("button", { name: "Add the sample documents" }).click();
  await expect(main.getByText("5 documents read, 198 rules.").first()).toBeVisible();
  await main.getByRole("link", { name: "Ask a question" }).click();
  main = page.getByRole("main");
  await main.getByRole("textbox", { name: "Your question" }).fill("What does it cost to cancel a membership?");
  await main.getByRole("button", { name: "Ask", exact: true }).click();
  await main.getByRole("button", { name: /^\d+ (source|quotes from)/ }).click();
  await expect(main.getByText(/Quoted from source/).first()).toBeVisible();
});

test("the eleventh question meets the limit, which the page then opens with, and recorded answers still work", async ({ page, request }) => {
  const headers = { "x-forwarded-for": `${VISITOR}3` };
  for (let i = 0; i < 10; i++) expect((await request.post(`${URL}/api/halden-goods/ask`, { headers, data: { question: `${QUESTION} ${i}` } })).status()).toBe(200);
  const main = await open(page, "/halden-goods/ask", `${VISITOR}3`);
  await expect(main).toContainText("You've asked today's 10 questions.");
  await expect(main.getByRole("button", { name: "Ask", exact: true })).toHaveAttribute("aria-disabled", "true");
  const before = prompts.length;
  await main.getByRole("button", { name: "How many days do I have to return something?" }).first().click();
  await expect(main.getByText(/This answer was recorded/)).toBeVisible();
  expect(prompts).toHaveLength(before);
});

for (const what of ["store", "model"] as const) {
  test(`with the ${what} not working, the visitor gets the recorded answers`, async ({ page }) => {
    works[what] = false;
    const main = await open(page, "/brightwater-labs/ask", `${VISITOR}1${what.length}`);
    if (what === "model") {
      await main.getByRole("textbox", { name: "Your question" }).fill(QUESTION);
      await main.getByRole("button", { name: "Ask", exact: true }).click();
    }
    await expect(main).toContainText("Live answers aren't working right now.");
    await expect(main).toContainText("These answers were recorded earlier.");
    works[what] = true;
  });
}

test("the day's money gone, the page says so", async ({ page }) => {
  for (const key of counts.keys()) if (key.startsWith("spent:")) counts.set(key, 2_000_000);
  await expect(await open(page, "/halden-goods/ask", `${VISITOR}4`)).toContainText("The demo has used today's budget for live answers.");
});

test("no question, answer, address or key is in the server's log", () => {
  expect(log).toContain("Ready");
  for (const said of ["mattress", "membership", "Here is what the policy says", VISITOR, "made-up"]) expect(log).not.toContain(said);
});
