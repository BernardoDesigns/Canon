import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { CompanyDocument } from "./company.ts";
import type { Comparison } from "./compare.ts";
import { ROOT } from "./paths.ts";
import type { Reading, ReadReason } from "./read.ts";
import type { Tenant } from "./tenants.ts";

/**
 * Each person's own company (Phase 3b): where it lives, what is saved about it, and where it stands. `setup.ts` fills it.
 * Everything is in one folder per person under .canon-private/, which git ignores.
 */

/** The address of a person's own company. The same for everyone: whose it is comes from the sign-in. */
export const OWN = "mine";

export const MAX_DOCUMENTS = 10;
export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
/** The most one setup may spend, from an empty company until "Start over", and the part of it kept for comparing. */
export const SETUP_BUDGET_USD = 0.5;
export const COMPARE_HOLD_USD = 0.06;

export type RefusedReason = "too-big" | "too-many" | "unsupported" | "already-added";
export interface Upload {
  name: string;
  bytes: Uint8Array;
}
/** Which money ran out: this setup's 50¢ or the day's $2. */
export type MoneyReason = "setup-budget" | "daily-budget";

export interface SavedDocument extends Omit<CompanyDocument, "reading"> {
  sha256: string;
  /** What Canon read in it, kept so the file is never opened again. */
  text: string | null;
  state: "waiting" | "reading" | "read" | "not-read";
  /** Why it is waiting. Null when it is simply next. */
  waits: MoneyReason | null;
  reading: Reading | null;
}
export interface Saved {
  documents: SavedDocument[];
  spent_usd: number;
  /** The last comparison that worked, and the documents it covered, by path. */
  comparison: Comparison | null;
  compared: string[];
  /** Why the newest documents weren't compared. */
  notCompared: Exclude<Comparison["reason"], "too-few" | "budget"> | MoneyReason;
  /** Which pages-<n> folder Canon answers from. 0 when there is none. Never a number the company had before it was emptied. */
  pages: number;
  /** The last pages couldn't be made, so the ones from before are still used. */
  failed: boolean;
  /** The day the model read them, while the company holds the sample documents and nothing else. */
  samples?: string;
}

export interface SetupDocument {
  name: string;
  state: SavedDocument["state"];
  reason: ReadReason | MoneyReason | null;
  rules: number;
  older: number;
  gone: number;
  left_out: number;
  disagrees_with: string[];
  picture_pages: number[];
}
export interface Setup {
  state: "empty" | "waiting" | "reading" | "comparing" | "ready" | "failed";
  /** Whether there are pages to answer from, whatever else is going on. */
  answers: boolean;
  documents: SetupDocument[];
  not_compared: { reason: NonNullable<Saved["notCompared"]>; documents: string[] } | null;
  spent_usd: number;
  /** The company holds only the sample documents, which the model read on this day. */
  samples?: string;
}

export const EMPTY: Saved = { documents: [], spent_usd: 0, comparison: null, compared: [], notCompared: null, pages: 0, failed: false };

/** One company being read. Lives in memory, so after a restart nothing is running and what wasn't finished is waiting. */
export interface Run {
  cancelled: boolean;
  phase: "reading" | "comparing" | null;
  /** Null until it is loaded. */
  saved: Saved | null;
  /** File work in progress, one at a time, so "Start over" can wait for it before it deletes. */
  files: Promise<unknown>;
  listeners: Set<(s: Setup) => void>;
  done: Promise<void>;
}
/** A run whose company is loaded. */
export type Going = Run & { saved: Saved };
/** On globalThis, because the dev server loads this file again after an edit, and once for each route. */
export const shared = ((globalThis as { canonSetups?: { runs: Map<string, Run>; reserved: number; asking: Promise<unknown> } }).canonSetups ??= { runs: new Map(), reserved: 0, asking: Promise.resolve() });

export class Cancelled extends Error {}

export const today = () => new Date().toISOString().slice(0, 10);

/** A person's folder. The name is a one-way hash, so no email is in a path. */
export const ownFolder = (email: string, root = ROOT) => path.join(root, ".canon-private", createHash("sha256").update(email.trim().toLowerCase()).digest("hex"));

/** What is saved, or the newer copy in memory while the company is being read. */
export async function load(dir: string): Promise<Saved> {
  const going = shared.runs.get(dir)?.saved;
  if (going) return going;
  const file = path.join(dir, "setup.json");
  return existsSync(file) ? (JSON.parse(await readFile(file, "utf8")) as Saved) : structuredClone(EMPTY);
}

/** A person's company, as a tenant with its own root, which holds the same layout as the repo does for the demo companies. */
export async function ownCompany(email: string, root = ROOT): Promise<Tenant & { root: string }> {
  const dir = ownFolder(email, root);
  return { id: OWN, name: "Your company", kind: "private", description: "The documents you added", root: path.join(dir, `pages-${(await load(dir)).pages}`) };
}

export const hasRules = (d: SavedDocument) => Boolean(d.reading?.rules.length);

export function view(s: Saved, phase: Run["phase"]): Setup {
  const waiting = (d: SavedDocument) => d.state === "waiting" || (d.state === "reading" && !phase);
  const count = (list: { rule: { doc: number } }[] | undefined, i: number) => list?.filter((r) => r.rule.doc === i).length ?? 0;
  const ruled = s.documents.filter(hasRules);
  const left = ruled.filter((d) => !s.compared.includes(d.path));
  // Stopped before the newest documents were compared: nothing was saved about why, and the pages are the ones from before.
  const cutOff = !phase && s.pages > 0 && ruled.length > 1;
  const why = s.notCompared ?? (cutOff ? "failed" : null);
  const idle = !s.documents.length ? "empty" : s.failed ? "failed" : !s.pages && s.documents.some(waiting) ? "waiting" : "ready";
  return {
    state: phase ?? idle,
    answers: s.pages > 0,
    documents: s.documents.map((d, i) => ({
      name: d.name,
      state: waiting(d) ? "waiting" : d.state,
      reason: d.waits ?? d.reading?.reason ?? null,
      rules: d.reading?.rules.length ?? 0,
      older: count(s.comparison?.changed, i),
      gone: count(s.comparison?.gone, i),
      left_out: d.reading?.dropped ?? 0,
      disagrees_with: [...new Set((s.comparison?.disagreements ?? []).filter((x) => x.rules.some((r) => r.doc === i)).flatMap((x) => x.rules.map((r) => r.doc)))].filter((o) => o !== i).map((o) => s.documents[o]!.name),
      picture_pages: d.reading?.picturePages ?? [],
    })),
    not_compared: why && left.length ? { reason: why, documents: left.map((d) => d.name) } : null,
    spent_usd: s.spent_usd,
    ...(s.samples ? { samples: s.samples } : {}),
  };
}

/** Where a person's company stands. */
export async function getSetup(dir: string): Promise<Setup> {
  return view(await load(dir), shared.runs.get(dir)?.phase ?? null);
}

export const isBusy = (dir: string) => shared.runs.has(dir);

/** File work for one run. Never starts once the run was stopped. */
export function files<T>(run: Run, work: () => Promise<T>): Promise<T> {
  const next = run.files.then(() => {
    if (run.cancelled) throw new Cancelled();
    return work();
  });
  run.files = next.catch(() => {});
  return next;
}

/** Saves where a run stands and tells whoever is watching. */
export async function save(run: Going, dir: string): Promise<void> {
  await files(run, async () => {
    await writeFile(path.join(dir, "setup.tmp"), JSON.stringify(run.saved));
    await rename(path.join(dir, "setup.tmp"), path.join(dir, "setup.json"));
  });
  const now = view(run.saved, run.phase);
  for (const tell of run.listeners) tell(now);
}
