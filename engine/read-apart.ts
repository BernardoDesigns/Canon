import { execFile } from "node:child_process";
import { stat } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { ROOT } from "./paths.ts";
import { documentText } from "./read.ts";
import { formatOf } from "./text.ts";

/** A real document takes a second at most. */
const TIME_LIMIT_MS = 5_000;
const MEMORY_LIMIT_MB = 1_024;
/** Plain text this short can't take long, however it is built. */
const SMALL_BYTES = 20_000;

/**
 * A file's text, like `documentText`, for a file someone sent. A small file can be built to take an hour or all of the
 * memory, so it is opened in a process of its own, which is stopped at a limit. Then the file counts as damaged.
 */
export async function documentTextApart(file: string, limitMs = TIME_LIMIT_MS): ReturnType<typeof documentText> {
  const format = formatOf(file);
  if ((format === "md" || format === "html") && (await stat(file)).size <= SMALL_BYTES) return documentText(file);
  try {
    // Nothing from the server's own settings, such as its key, goes along.
    const env = { PATH: process.env.PATH, NODE_ENV: process.env.NODE_ENV };
    const args = [`--max-old-space-size=${MEMORY_LIMIT_MB}`, "--import", "tsx", path.join(ROOT, "engine", "read-file.ts"), path.resolve(file)];
    const { stdout } = await promisify(execFile)(process.execPath, args, { cwd: ROOT, env, timeout: limitMs, killSignal: "SIGKILL", maxBuffer: 4 * 1024 * 1024 });
    return JSON.parse(stdout) as Awaited<ReturnType<typeof documentText>>;
  } catch (e) {
    const { code, signal } = e as { code?: unknown; signal?: unknown };
    console.error(`A document couldn't be opened within the limits (${signal ?? code ?? "no reply"}).`);
    return { reason: "damaged", picturePages: [] };
  }
}
