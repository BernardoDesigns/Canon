/**
 * The browser's way to a person's own documents (app/api/[tenant]/documents). The page is handed one, so a story hands it a
 * made-up one and never reaches the network. lib/kb/client.ts has the rest of the data; its folder is locked, and only this
 * page needs a reply that keeps coming.
 */
import type { Result } from "../../lib/kb/client.ts";
import type { ApiError } from "../../lib/kb/types.ts";
import { OWN_COMPANY } from "../shell/sections.ts";
import type { Refused, Setup } from "./documents.ts";

export interface Watch {
  /** The files that weren't taken. The rest have arrived. */
  refused: (files: Refused[]) => void;
  /** Where the company stands, each time something changes. */
  setup: (setup: Setup) => void;
}

export interface DocumentsClient {
  /** Where the company stands now. */
  look: () => Promise<Result<Setup>>;
  /** Sends files, or with none has what is waiting or failed read again. Ends when the reading does. A lost connection rejects. */
  read: (files: File[], watch: Watch) => Promise<Result<null>>;
  /** Adds the sample documents, already read. */
  addSamples: () => Promise<Result<Setup>>;
  startOver: () => Promise<Result<Setup>>;
}

export function documentsClient(f: typeof fetch = (...args) => fetch(...args)): DocumentsClient {
  const url = `/api/${OWN_COMPANY}/documents`;
  async function failed(res: Response): Promise<Result<never>> {
    const body = (await res.json().catch(() => ({ state: res.status >= 500 ? "server_error" : "bad_request", error: `Unexpected response (${res.status})` }))) as ApiError;
    const wait = Number(res.headers.get("retry-after"));
    return { ...body, ok: false, status: res.status, ...(wait > 0 ? { retry_after_seconds: wait } : {}) };
  }
  async function whole(init?: RequestInit, at = url): Promise<Result<Setup>> {
    const res = await f(at, { cache: "no-store", ...init });
    return res.ok ? { ok: true, data: (await res.json()) as Setup } : failed(res);
  }
  return {
    look: () => whole(),
    addSamples: () => whole({ method: "POST" }, `${url}/samples`),
    startOver: () => whole({ method: "DELETE" }),
    async read(files, watch) {
      const form = new FormData();
      for (const file of files) form.append("files", file);
      const res = await f(url, { method: "POST", ...(files.length ? { body: form } : {}) });
      if (!res.ok || !res.body) return failed(res);
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let rest = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return { ok: true, data: null };
        const lines = (rest + value).split("\n");
        rest = lines.pop()!;
        for (const line of lines) {
          const said = JSON.parse(line) as { refused: Refused[] } | Setup;
          if ("refused" in said) watch.refused(said.refused);
          else watch.setup(said);
        }
      }
    },
  };
}
