import { readFile } from "node:fs/promises";
import path from "node:path";
import { withAuthorizedTenant } from "../../../../auth/index.ts";
import { getSetup, isBusy, MAX_DOCUMENT_BYTES, MAX_DOCUMENTS, OWN, ownFolder, type Setup, type Upload } from "../../../../engine/setup-state.ts";
import { startOver, startSetup } from "../../../../engine/setup.ts";
import { apiError } from "../../../../lib/kb/http.ts";

/** Ten files at their largest, and a little for the form around them. */
const MAX_DROP_BYTES = MAX_DOCUMENTS * MAX_DOCUMENT_BYTES + 64 * 1024;

const busy = () => apiError(409, "busy", "Canon is still reading your documents. Add more when it is done.");

/** The files in a form, or null when it is too big. Stops as soon as it is, before the rest arrives. */
async function filesIn(req: Request): Promise<Upload[] | null> {
  if (Number(req.headers.get("content-length")) > MAX_DROP_BYTES) return null;
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  for await (const chunk of req.body ?? []) {
    size += chunk.length;
    if (size > MAX_DROP_BYTES) return null;
    chunks.push(chunk);
  }
  const form = await new Response(new Blob(chunks), { headers: { "content-type": req.headers.get("content-type")! } }).formData();
  const files = [...form.values()].filter((v) => typeof v !== "string");
  return Promise.all(files.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })));
}

/** GET → where the signed-in person's own company stands. In read-only demo mode, the finished one, which is the same for everyone. */
export const GET = withAuthorizedTenant(async (_req, { user }) => Response.json(await getSetup(ownFolder(user.email))), {
  documents: true,
  demo: async (_req, { tenant }) =>
    tenant.id === OWN
      ? Response.json(JSON.parse(await readFile(path.join(tenant.root, "setup.json"), "utf8")))
      : apiError(403, "not_your_company", "Only your own company has documents to look at here."),
});

/**
 * POST a form with files → takes the ones that fit and reads them. POST with no form → reads again what is waiting or
 * failed. Either way the reply is a stream with one JSON object on each line: first the files that were refused, then the
 * whole setup each time something changes. Closing it doesn't stop the reading.
 */
export const POST = withAuthorizedTenant(async (req, { user }) => {
  const dir = ownFolder(user.email);
  if (isBusy(dir)) return busy();
  let uploads: Upload[] | null = [];
  if (req.headers.get("content-type")?.startsWith("multipart/form-data")) {
    try {
      uploads = await filesIn(req);
    } catch {
      return apiError(400, "bad_request", "The files didn't arrive in one piece. Try again.");
    }
    if (!uploads) return apiError(413, "too_big", `That is more than ${(MAX_DOCUMENTS * MAX_DOCUMENT_BYTES) / 1024 / 1024} MB at once. Nothing was added.`);
    if (!uploads.length) return apiError(400, "bad_request", "Send at least one file");
  }
  const run = await startSetup(dir, uploads);
  if (run === "busy") return busy();
  let stop = () => {};
  const lines = new ReadableStream<Uint8Array>({
    async start(out) {
      const send = (value: { refused: typeof run.refused } | Setup) => out.enqueue(new TextEncoder().encode(`${JSON.stringify(value)}\n`));
      send({ refused: run.refused });
      stop = run.watch(send);
      void run.done.then(() => {
        stop();
        out.close();
      }).catch(() => {});
    },
    cancel: () => stop(),
  });
  return new Response(lines, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" } });
}, { documents: true });

/** DELETE → "Start over": the person's files, pages and progress are gone, and the company is empty again. */
export const DELETE = withAuthorizedTenant(async (_req, { user }) => {
  const dir = ownFolder(user.email);
  await startOver(dir);
  return Response.json(await getSetup(dir));
}, { documents: true });
