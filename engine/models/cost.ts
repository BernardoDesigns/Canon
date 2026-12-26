import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { ROOT } from "../paths.ts";
import { BATCH_DISCOUNT, DEFAULT_DAILY_BUDGET_USD, PRICE_PER_MTOK } from "./config.ts";
import type { Usage } from "./types.ts";

export function costUsd(u: Usage, batch = false): number {
  const m = batch ? BATCH_DISCOUNT : 1;
  const usd =
    (u.input_tokens * PRICE_PER_MTOK.input * m +
      u.output_tokens * PRICE_PER_MTOK.output * m +
      u.cache_creation_input_tokens * PRICE_PER_MTOK.cacheWrite +
      u.cache_read_input_tokens * PRICE_PER_MTOK.cacheRead) /
    1_000_000;
  return Math.round(usd * 1_000_000) / 1_000_000;
}

export function dailyBudgetUsd(): number {
  const set = process.env.CANON_DAILY_BUDGET_USD?.trim();
  const v = Number(set);
  // 0 is a limit too: nothing live runs.
  return set && Number.isFinite(v) && v >= 0 ? v : DEFAULT_DAILY_BUDGET_USD;
}

function ledgerFile(root: string, day: string): string {
  return path.join(root, ".canon-cache", "usage", `${day}.json`);
}

const today = () => new Date().toISOString().slice(0, 10);

/** Total live API spend recorded today, in USD. */
export async function spentToday(root = ROOT, day = today()): Promise<number> {
  const file = ledgerFile(root, day);
  if (!existsSync(file)) return 0;
  return (JSON.parse(await readFile(file, "utf8")) as { usd: number }).usd;
}

let writing: Promise<unknown> = Promise.resolve();

/** Adds a live call's cost to today's ledger, one at a time, so calls that end together all count. Mock calls are never recorded. */
export function recordSpend(usd: number, root = ROOT, day = today()): Promise<number> {
  const next = writing.then(() => addSpend(usd, root, day));
  writing = next.catch(() => {});
  return next;
}

async function addSpend(usd: number, root: string, day: string): Promise<number> {
  const total = (await spentToday(root, day)) + usd;
  const file = ledgerFile(root, day);
  await mkdir(path.dirname(file), { recursive: true });
  // Whole or not at all: a half-written ledger can't be read, and then nothing live runs until tomorrow.
  const next = `${file}.${randomUUID()}.tmp`;
  await writeFile(next, JSON.stringify({ day, usd: Math.round(total * 1_000_000) / 1_000_000 }));
  await rename(next, file);
  return total;
}

/** What an answer says when the budget is spent. Written for the person asking, who can't change a setting. */
export const DAILY_BUDGET_REASON = "Canon has used its daily budget for live answers. It resets at midnight UTC. Until then, a person needs to answer this.";

/** The operator's message (logs and the eval CLI). Answers show DAILY_BUDGET_REASON instead. */
export class BudgetExceededError extends Error {
  constructor(spent: number, budget: number) {
    super(`Daily budget reached: $${spent.toFixed(2)} of $${budget.toFixed(2)} spent today. Raise CANON_DAILY_BUDGET_USD or wait until tomorrow (UTC).`);
    this.name = "BudgetExceededError";
  }
}

/** Throws before a live call when today's spend has reached the budget. */
export async function assertBudget(root = ROOT): Promise<void> {
  const spent = await spentToday(root);
  const budget = dailyBudgetUsd();
  if (spent >= budget) throw new BudgetExceededError(spent, budget);
}

/**
 * Where a live call's cost is counted. `reserve` runs before the call with the most it
 * could cost, and throws BudgetExceededError when the day can't cover it. What it returns
 * is called once afterwards with the real cost. A call that is never settled stays
 * counted at whatever the ledger set aside.
 */
export interface Ledger {
  reserve(usd: number): Promise<(actualUsd: number) => Promise<void>>;
}

/** The ledger file under `root`. It sets nothing aside: one local app has one person asking. */
export function fileLedger(root = ROOT): Ledger {
  return {
    async reserve() {
      await assertBudget(root);
      return async (actual) => {
        if (actual > 0) await recordSpend(actual, root);
      };
    },
  };
}
