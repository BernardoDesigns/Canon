/**
 * Has the model read a sample company once, the way "Your company" does, and keeps everything it made:
 *   tsx --env-file=<.env.local> tools/samples/read.ts <folder of documents> <new folder for the results> [repo root for the day's spending]
 * It costs money when a key is set, so it stops when the results folder exists. One company stops at 50¢.
 */
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { getStructuredProvider } from "../../engine/models/index.ts";
import { ROOT } from "../../engine/paths.ts";
import { startSetup } from "../../engine/setup.ts";
import { load } from "../../engine/setup-state.ts";

const [from, to, root = ROOT] = process.argv.slice(2);
if (!from || !to) throw new Error("Say which folder to read, and where the results go.");
if (existsSync(to)) throw new Error(`${to} is there already. A paid run is never made twice by accident.`);

const names = (await readdir(from)).filter((name) => !name.startsWith(".")).sort();
const uploads = await Promise.all(names.map(async (name) => ({ name, bytes: new Uint8Array(await readFile(path.join(from, name))) })));
const dir = path.resolve(to);
await mkdir(dir, { recursive: true });

const start = Date.now();
const log: string[] = [];
const say = (line: string) => {
  const timed = `${((Date.now() - start) / 1000).toFixed(1)}s ${line}`;
  log.push(timed);
  console.log(timed);
};
say(`provider ${(await getStructuredProvider()).name}, ${names.length} documents`);
const run = await startSetup(dir, uploads, path.resolve(root));
if (run === "busy") throw new Error("This folder is already being read.");
say(`refused ${JSON.stringify(run.refused)}`);
run.watch((now) => say(`${now.state} $${now.spent_usd.toFixed(4)} ${now.documents.map((d) => `${d.name}:${d.reason ?? d.state}:${d.rules}`).join(" ")}`));
await run.done;
const saved = await load(dir);
say(`done, $${saved.spent_usd.toFixed(4)}, pages ${saved.pages}, failed ${saved.failed}, not compared ${saved.notCompared}`);
await writeFile(path.join(dir, "run.log"), `${log.join("\n")}\n`);
