import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { BudgetExceededError, dailyBudgetUsd, type Ledger } from "../engine/models/cost.ts";
import { DEMO_DAILY_BUDGET_USD, QUESTIONS_PER_VISITOR_PER_DAY } from "./limits.ts";

/**
 * The public demo's two counts, live questions per visitor and money per day, in one
 * hosted store (docs/specs/live-demo.md). Vercel runs several copies of the app at
 * once, so a count in a file or in memory would let each copy spend the whole budget.
 */
export interface Counts {
  /** Adds `by` in one step and returns the new count. The count is deleted at `expiresAt`. */
  add(key: string, by: number, expiresAt: number): Promise<number>;
  /** The count now, 0 when there is none. Changes nothing. */
  read(key: string): Promise<number>;
}

const STORE_TIMEOUT_MS = 3_000;

/** Upstash Redis over plain web requests. Throws when the store can't be reached or its reply makes no sense, and never repeats a request. */
export function redisCounts(url: string, token: string): Counts {
  const send = async (commands: (string | number)[][]): Promise<unknown[]> => {
    const res = await fetch(new URL("/pipeline", url), {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(commands),
      cache: "no-store",
      signal: AbortSignal.timeout(STORE_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`The store answered ${res.status}.`);
    const replies = (await res.json()) as { result?: unknown; error?: string }[];
    return commands.map((_, i) => {
      if (replies[i]?.error || replies[i]?.result === undefined) throw new Error("The store refused a command.");
      return replies[i].result;
    });
  };
  const count = (v: unknown): number => {
    const n = v === null ? 0 : Number(v);
    if (!Number.isSafeInteger(n)) throw new Error("The store's count isn't a whole number.");
    return n;
  };
  return {
    async add(key, by, expiresAt) {
      const [total] = await send([["INCRBY", key, by], ["PEXPIREAT", key, expiresAt]]);
      // Less than what was just added can't be the count, and a wrong count would let a question through.
      if (typeof total !== "number" || total < by) throw new Error("The store didn't return the new count.");
      return count(total);
    },
    async read(key) {
      return count((await send([["GET", key]]))[0]);
    },
  };
}

const DAY_MS = 86_400_000;
const day = (now: number) => new Date(now).toISOString().slice(0, 10);
/** Two hours into the next day, so a question asked at midnight can still be settled. */
const expiry = (now: number) => (Math.floor(now / DAY_MS) + 1) * DAY_MS + 2 * 3_600_000;

/** Takes `n` off a count. If the store is gone by then, the higher count stays: that only ever refuses more. */
const giveBackTo = (counts: Counts) => async (key: string, n: number, now: number): Promise<void> => {
  if (n) await counts.add(key, -n, expiry(now)).catch((e: unknown) => console.error("A count for live questions couldn't be given back:", e));
};

/** Money is counted in millionths of a dollar, so it adds up exactly. */
const micro = (usd: number) => Math.ceil(Math.round(usd * 1e9) / 1e3);

/**
 * One shared daily budget. The most a call could cost is added before it is sent and
 * taken off again when it doesn't fit, so calls that start together can't pass the limit.
 */
export function demoLedger(counts: Counts, now: () => number = Date.now): Ledger & { /** False when today's money can't cover `usd` more. Sets nothing aside. */ covers(usd: number): Promise<boolean> } {
  const budget = () => Math.min(dailyBudgetUsd(), DEMO_DAILY_BUDGET_USD);
  const giveBack = giveBackTo(counts);
  return {
    async reserve(usd) {
      const t = now();
      const key = `spent:${day(t)}`;
      const aside = micro(usd);
      const total = await counts.add(key, aside, expiry(t));
      if (total > micro(budget())) {
        await giveBack(key, aside, t);
        throw new BudgetExceededError((total - aside) / 1e6, budget());
      }
      return async (actual) => {
        await giveBack(key, aside - micro(actual), t);
      };
    },
    async covers(usd) {
      return (await counts.read(`spent:${day(now())}`)) + micro(usd) <= micro(budget());
    },
  };
}

/** The part of an address that stands for one visitor: all of an IPv4, the first half of an IPv6, where one person holds the rest. */
export function visitorAddress(ip: string): string {
  if (isIP(ip) !== 6) return ip;
  // The URL parser writes every IPv6 the same way, in lower case, with at most one "::" and no dots.
  const [head = "", tail] = new URL(`http://[${ip.split("%")[0]}]`).hostname.slice(1, -1).split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const full = [...left, ...Array<string>(8 - left.length - right.length).fill("0"), ...right];
  // An IPv4 address written as IPv6 (::ffff:1.2.3.4) is that IPv4 address.
  if (full.slice(0, 5).every((p) => p === "0") && full[5] === "ffff") {
    return full.slice(6).flatMap((p) => [parseInt(p, 16) >> 8, parseInt(p, 16) & 255]).join(".");
  }
  return full.slice(0, 4).join(":");
}

/** Live questions per visitor. Only a scrambled form of the address is kept, and it changes every day. `secret` keys the scrambling. */
export function visitorQuestions(counts: Counts, secret: string, now: () => number = Date.now) {
  if (!secret) throw new Error("Visitors' addresses can't be scrambled without a secret.");
  const giveBack = giveBackTo(counts);
  const key = (ip: string, t: number) => `asked:${day(t)}:${createHmac("sha256", secret).update(`${day(t)}|${visitorAddress(ip)}`).digest("hex").slice(0, 32)}`;
  return {
    /** Counts one question. Null when today's are used up, else a way to give it back. */
    async take(ip: string): Promise<(() => Promise<void>) | null> {
      const t = now();
      const back = () => giveBack(key(ip, t), 1, t);
      if ((await counts.add(key(ip, t), 1, expiry(t))) <= QUESTIONS_PER_VISITOR_PER_DAY) return back;
      await back();
      return null;
    },
    /** How many are left today. Counts nothing. */
    async left(ip: string): Promise<number> {
      return Math.max(0, QUESTIONS_PER_VISITOR_PER_DAY - (await counts.read(key(ip, now()))));
    },
  };
}
