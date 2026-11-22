import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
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
  const v = Number(process.env.CANON_DAILY_BUDGET_USD);
  return Number.isFinite(v) && v > 0 ? v : DEFAULT_DAILY_BUDGET_USD;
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

/** Adds a live call's cost to today's ledger. Mock calls are never recorded. */
export async function recordSpend(usd: number, root = ROOT, day = today()): Promise<number> {
  const total = (await spentToday(root, day)) + usd;
  const file = ledgerFile(root, day);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify({ day, usd: Math.round(total * 1_000_000) / 1_000_000 }));
  return total;
}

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
