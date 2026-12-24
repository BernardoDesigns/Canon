import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { writeCompany } from "./company.ts";
import { compareDocuments, compareWorstCaseUsd, type ReadDocument } from "./compare.ts";
import { lintTenant } from "./lint.ts";
import { dailyBudgetUsd, spentToday } from "./models/cost.ts";
import { getStructuredProvider } from "./models/index.ts";
import { ModelCallError, type StructuredProvider } from "./models/types.ts";
import { ROOT } from "./paths.ts";
import { documentTextApart } from "./read-apart.ts";
import { type DocumentText, readDocument, worstCaseUsd } from "./read.ts";
import { Cancelled, COMPARE_HOLD_USD, EMPTY, files, type Going, hasRules, load, MAX_DOCUMENT_BYTES, MAX_DOCUMENTS, type MoneyReason, OWN, type RefusedReason, type Run, save, type Saved, type SavedDocument, SETUP_BUDGET_USD, type Setup, shared, today, type Upload, view } from "./setup-state.ts";
import { formatOf } from "./text.ts";

/**
 * Fills a person's own company (Phase 3b): takes their files, reads and compares them within a spending cap, and makes the
 * pages Canon answers from. `setup-state.ts` says where all of that is kept.
 */

/** With replies as long as they may be, a third never fits in the 50¢. */
const READS_AT_ONCE = 2;

/** Takes the files that fit and names the ones that don't. */
async function take(run: Going, dir: string, uploads: Upload[]): Promise<{ name: string; reason: RefusedReason }[]> {
  const refused: { name: string; reason: RefusedReason }[] = [];
  const { documents } = run.saved;
  for (const { name, bytes } of uploads) {
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const format = formatOf(name);
    const reason = !format ? "unsupported" : bytes.length > MAX_DOCUMENT_BYTES ? "too-big" : documents.some((d) => d.sha256 === sha256) ? "already-added" : documents.length >= MAX_DOCUMENTS ? "too-many" : null;
    if (reason) {
      refused.push({ name, reason });
      continue;
    }
    // Canon's own name for the file. It starts with a number, so it is never taken for a person's saved answer.
    const plain = path.parse(name).name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-|-$/g, "");
    const added = today();
    const file = `raw/${OWN}/${added}/${documents.length + 1}${plain && `-${plain}`}.${format}`;
    await files(run, async () => {
      await mkdir(path.dirname(path.join(dir, file)), { recursive: true });
      await writeFile(path.join(dir, file), bytes);
    });
    delete run.saved.samples;
    documents.push({ path: file, name, added, sha256, state: "waiting", waits: null, text: null, reading: null });
  }
  // Saved before any is opened, so a server that stops now still knows them.
  if (documents.length) await save(run, dir);
  return refused;
}

const SAMPLES = path.join(ROOT, "samples/larkspur-climbing");

/** Takes the sample documents and what the model once found in them, as if they were added today. */
async function takeSamples(run: Going, dir: string, read: Saved): Promise<[]> {
  if (run.saved.documents.length) throw new Cancelled(); // Someone was faster.
  const [then, added] = [read.documents[0]!.added, today()];
  const moved = (file: string) => file.replace(then, added);
  const documents = read.documents.map((d) => ({ ...d, path: moved(d.path), added }));
  // Before anything is written, so whoever looks meanwhile sees samples being added and not documents being read.
  Object.assign(run.saved, { documents, comparison: read.comparison, compared: read.compared.map(moved), samples: then });
  await files(run, async () => {
    for (const d of documents) {
      await mkdir(path.dirname(path.join(dir, d.path)), { recursive: true });
      await copyFile(path.join(SAMPLES, "start-here", d.name), path.join(dir, d.path));
    }
  });
  await save(run, dir);
  return [];
}

/**
 * Sets a call's worst case aside when it fits in what is left of the setup and the day, beside the calls already going.
 * Otherwise says which ran out. One at a time across every company, so two can't be promised the same money.
 */
function reserve(run: Going, going: number, worst: number, hold: number, root: string): Promise<MoneyReason | null> {
  const next = shared.asking.then(async () => {
    if (!worst) return null;
    if (run.saved.spent_usd + going + worst + hold > SETUP_BUDGET_USD) return "setup-budget" as const;
    // Read first: a call that ends meanwhile is then counted twice, never missed.
    const { reserved } = shared;
    if ((await spentToday(root)) + reserved + worst > dailyBudgetUsd()) return "daily-budget" as const;
    shared.reserved += worst;
    return null;
  });
  shared.asking = next.catch(() => {});
  return next;
}

/** The model, for as long as the run goes on. Once its company is emptied nothing more is sent, not even a second try. */
async function whileGoing(run: Run): Promise<StructuredProvider> {
  const provider = await getStructuredProvider();
  return {
    name: provider.name,
    structured: async (request) => {
      if (run.cancelled) throw new ModelCallError("temporary", "The company was emptied.", { retryAfterMs: 0 });
      return provider.structured(request);
    },
  };
}

async function readAll(run: Going, dir: string, root: string, live: boolean): Promise<void> {
  const queue: { doc: SavedDocument; text: DocumentText; worst: number }[] = [];
  for (const doc of run.saved.documents) {
    if (doc.state === "read" || (doc.state === "not-read" && doc.reading?.reason !== "failed")) continue;
    Object.assign(doc, { state: "waiting", waits: null, reading: null });
    const text = await documentTextApart(path.join(dir, doc.path));
    if ("reason" in text) Object.assign(doc, { state: "not-read", reading: { ...text, rules: [], dropped: 0, instructions: [], date: null, cost_usd: 0 } });
    else {
      doc.text = text.text;
      queue.push({ doc, text, worst: live ? worstCaseUsd(text) : 0 });
    }
  }
  await save(run, dir);

  const going = new Map<Promise<void>, number>();
  try {
    while (queue.length || going.size) {
      const reserved = [...going.values()].reduce((a, b) => a + b, 0);
      let next = -1;
      for (const [i, q] of going.size < READS_AT_ONCE ? queue.entries() : []) {
        q.doc.waits = await reserve(run, reserved, q.worst, COMPARE_HOLD_USD, root);
        if (!q.doc.waits) {
          next = i;
          break;
        }
      }
      if (next < 0) {
        // What is being read may cost less than its worst case, and leave room.
        if (!going.size) break;
        await Promise.race(going.keys());
        continue;
      }
      const { doc, text, worst } = queue.splice(next, 1)[0]!;
      doc.state = "reading";
      const reading = (async () => {
        try {
          await save(run, dir);
          const result = await readDocument(path.join(dir, doc.path), { root, doc: text, provider: await whileGoing(run) });
          run.saved.spent_usd += result.cost_usd;
          if (result.reason === "budget") Object.assign(doc, { state: "waiting", waits: "daily-budget" });
          else Object.assign(doc, { state: result.rules.length ? "read" : "not-read", reading: result });
        } finally {
          shared.reserved -= worst;
        }
        await save(run, dir);
      })().finally(() => going.delete(reading));
      going.set(reading, worst);
      reading.catch(() => {}); // The loop's own race reports it. This one keeps a second failure from ending the server.
    }
  } finally {
    // When something goes wrong, a reply that is on its way is already paid for, so it is still kept.
    await Promise.allSettled(going.keys());
  }
  await save(run, dir);
}

async function compareAll(run: Going, dir: string, root: string, live: boolean): Promise<void> {
  const s = run.saved;
  const ruled = s.documents.filter(hasRules).map((d) => d.path);
  if (ruled.length < 2 || ruled.every((p) => s.compared.includes(p))) return;
  run.phase = "comparing";
  await save(run, dir);
  // Every document keeps its place, with no rules when it wasn't read, so what is found points at the right one.
  const list: ReadDocument[] = s.documents.map((d) => ({ name: d.name, rules: d.reading?.rules ?? [], dropped: d.reading?.dropped ?? 0, date: d.reading?.date ?? null, picturePages: d.reading?.picturePages ?? [] }));
  const worst = live ? compareWorstCaseUsd(list) : 0;
  s.notCompared = await reserve(run, 0, worst, 0, root);
  if (s.notCompared) return;
  try {
    const result = await compareDocuments(list, { root, provider: await whileGoing(run) });
    s.spent_usd += result.cost_usd;
    if (result.reason === null) Object.assign(s, { comparison: result, compared: ruled });
    else s.notCompared = result.reason === "budget" ? "daily-budget" : (result.reason as "failed" | "not-read");
  } finally {
    shared.reserved -= worst;
  }
}

/** Makes a new set of pages beside the one in use, and switches to it only when it passes lint. */
async function makePages(run: Going, dir: string): Promise<void> {
  const s = run.saved;
  if (!s.documents.some(hasRules)) return;
  // Answers are remembered by folder, so an emptied company never gets a number it had before.
  const next = s.pages ? s.pages + 1 : Date.now();
  const root = path.join(dir, `pages-${next}`);
  await files(run, async () => {
    await rm(root, { recursive: true, force: true });
    await mkdir(path.join(root, "config"), { recursive: true });
    await writeFile(path.join(root, "config/tenants.yaml"), `tenants:\n  - {id: ${OWN}, name: Your company, kind: private, description: Added documents}\n`);
    await symlink("../raw", path.join(root, "raw"));
    // The comparison counts places among all the documents, so the ones with nothing to show stay in the list.
    await writeCompany(OWN, s.documents.map((d) => ({ ...d, reading: d.reading ?? { rules: [], instructions: [], date: null } })), s.comparison, { root, today: today() });
    const errors = (await lintTenant(OWN, root)).filter((f) => f.level === "error");
    if (errors.length) throw new Error(`The new pages have ${errors.length} lint errors, the first: ${errors[0]!.rule}`);
    s.pages = next;
    s.failed = false;
    // The set before this one stays, for a question that is being answered from it.
    await rm(path.join(dir, `pages-${next - 2}`), { recursive: true, force: true });
  });
}

/**
 * Adds files, or with none reads again what is waiting or failed. Returns once the files are saved. The reading goes on by
 * itself, whether anyone watches or not. In place of files it takes what was once found in the samples. Whoever watches is told where things stand at once, then at each change. "busy" when this company is already being read.
 */
export async function startSetup(dir: string, uploads: Upload[] | Saved, root = ROOT): Promise<"busy" | { refused: { name: string; reason: RefusedReason }[]; watch: (tell: (s: Setup) => void) => () => void; done: Promise<void> }> {
  if (shared.runs.has(dir)) return "busy";
  let settle = () => {};
  // Covers taking the files too, for whoever waits for this run.
  const done = new Promise<void>((resolve) => (settle = resolve));
  const run: Run = { cancelled: false, phase: "reading", saved: null, files: Promise.resolve(), listeners: new Set(), done };
  shared.runs.set(dir, run);
  const end = () => {
    if (shared.runs.get(dir) === run) shared.runs.delete(dir);
    settle();
  };
  let refused: { name: string; reason: RefusedReason }[];
  let going: Going;
  try {
    const saved = await load(dir);
    going = Object.assign(run, { saved });
    refused = await (Array.isArray(uploads) ? take(going, dir, uploads) : takeSamples(going, dir, uploads));
  } catch (e) {
    end();
    if (e instanceof Cancelled) return "busy"; // It is being emptied.
    throw e;
  }
  const { saved } = going;
  const work = async () => {
    try {
      if (!saved.documents.length) return;
      if (saved.samples && saved.pages && refused.length) return; // Nothing was taken, and the samples are done.
      const live = (await getStructuredProvider()).name !== "mock";
      await readAll(going, dir, root, live);
      await compareAll(going, dir, root, live);
      await makePages(going, dir);
    } catch (e) {
      if (e instanceof Cancelled) return;
      // The person's words are never logged, only what went wrong. A message about a file has its name in quotes.
      console.error("Setting up a company failed:", e instanceof Error ? `${e.name}: ${e.message.replace(/'[^']*'/g, "a file")}` : "unknown error");
      saved.failed = true;
    } finally {
      run.phase = null;
      if (!run.cancelled && saved.documents.length) await save(going, dir).catch(() => {});
      run.cancelled = true; // Whatever is still on its way back can't write any more.
      end();
    }
  };
  void work();
  return {
    refused,
    done,
    watch: (tell) => {
      tell(view(saved, run.phase));
      run.listeners.add(tell);
      return () => void run.listeners.delete(tell);
    },
  };
}

/**
 * Fills an empty company with the sample documents, for free: they were read once, and only the pages are made here. A
 * company that has documents is left as it is.
 */
export async function addSamples(dir: string, root = ROOT): Promise<"busy" | "done"> {
  const read = JSON.parse(await readFile(path.join(SAMPLES, "saved/setup.json"), "utf8")) as Saved;
  const going = shared.runs.get(dir);
  if (going) {
    if (!going.saved?.samples) return "busy";
    await going.done; // Another tab is adding them.
    return "done";
  }
  if ((await load(dir)).documents.length) return "done";
  const run = await startSetup(dir, read, root);
  if (run === "busy") return run;
  await run.done;
  return "done";
}

/** Empties a person's company. A reading that is going on is stopped, and what it already sent still counts in the day's spending. */
export async function startOver(dir: string): Promise<void> {
  const run = shared.runs.get(dir);
  if (run) run.cancelled = true;
  // Stands in its place, empty and busy, until the files are gone.
  const emptied = (async () => {
    await run?.files;
    await rm(dir, { recursive: true, force: true });
  })();
  const empty: Run = { cancelled: true, phase: null, saved: structuredClone(EMPTY), files: emptied.catch(() => {}), listeners: new Set(), done: Promise.resolve() };
  shared.runs.set(dir, empty);
  try {
    await emptied;
  } finally {
    if (shared.runs.get(dir) === empty) shared.runs.delete(dir);
  }
  for (const tell of run?.listeners ?? []) tell(view(EMPTY, null));
}
