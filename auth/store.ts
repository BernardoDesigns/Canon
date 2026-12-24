import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { ROOT } from "../engine/paths.ts";

/**
 * The small key-value store behind the auth gate: rate limit and daily cap counters,
 * and the Auth.js users, accounts and one-time sign-in tokens.
 *
 * The full app keeps files. The read-only demo and the tests count in memory: on Vercel
 * each running copy counts for itself, which is fine while no request costs money.
 * Live questions on a hosted copy (Phase 4b) plug a hosted store in behind this same
 * interface. Nothing else changes.
 */
export interface Store {
  get<T>(key: string): Promise<T | null>;
  /** `ttlMs` makes the value expire; without it the value is kept. */
  set<T>(key: string, value: T, ttlMs?: number): Promise<void>;
  del(key: string): Promise<void>;
  /** Adds one and returns the new count. The TTL starts when the key is created. */
  incr(key: string, ttlMs: number): Promise<number>;
  /** Takes one back, never below zero, keeping the TTL. A missing or expired key stays missing. */
  decr(key: string): Promise<void>;
}

interface Entry<T> { value: T; expiresAt: number | null }
const live = <T>(e: Entry<T> | undefined | null, now: number): e is Entry<T> => !!e && (e.expiresAt === null || e.expiresAt > now);

export function memoryStore(now: () => number = Date.now): Store {
  const data = new Map<string, Entry<unknown>>();
  return {
    async get<T>(key: string) {
      const e = data.get(key);
      return live(e, now()) ? (e.value as T) : null;
    },
    async set(key, value, ttlMs) {
      data.set(key, { value, expiresAt: ttlMs ? now() + ttlMs : null });
    },
    async del(key) {
      data.delete(key);
    },
    async incr(key, ttlMs) {
      const e = data.get(key);
      const next = live(e, now()) ? { value: (e.value as number) + 1, expiresAt: e.expiresAt } : { value: 1, expiresAt: now() + ttlMs };
      data.set(key, next);
      return next.value;
    },
    async decr(key) {
      const e = data.get(key);
      if (live(e, now())) data.set(key, { value: Math.max(0, (e.value as number) - 1), expiresAt: e.expiresAt });
    },
  };
}

/**
 * One JSON file per key under `.canon-cache/store/` (gitignored). Keys are hashed
 * into file names, so an email in a key never becomes a path. Not safe across
 * several server processes at once; fine for one local dev server.
 */
export function fileStore(root = ROOT, now: () => number = Date.now): Store {
  const dir = path.join(root, ".canon-cache", "store");
  const file = (key: string) => path.join(dir, `${createHash("sha256").update(key).digest("hex")}.json`);
  const read = async <T>(key: string): Promise<Entry<T> | null> => {
    const f = file(key);
    if (!existsSync(f)) return null;
    const e = JSON.parse(await readFile(f, "utf8")) as Entry<T>;
    return live(e, now()) ? e : null;
  };
  const write = async <T>(key: string, e: Entry<T>) => {
    await mkdir(dir, { recursive: true });
    await writeFile(file(key), JSON.stringify(e));
  };
  return {
    async get<T>(key: string) {
      return (await read<T>(key))?.value ?? null;
    },
    async set(key, value, ttlMs) {
      await write(key, { value, expiresAt: ttlMs ? now() + ttlMs : null });
    },
    async del(key) {
      await rm(file(key), { force: true });
    },
    async incr(key, ttlMs) {
      const e = await read<number>(key);
      const next = e ? { value: e.value + 1, expiresAt: e.expiresAt } : { value: 1, expiresAt: now() + ttlMs };
      await write(key, next);
      return next.value;
    },
    async decr(key) {
      const e = await read<number>(key);
      if (e) await write(key, { value: Math.max(0, e.value - 1), expiresAt: e.expiresAt });
    },
  };
}
