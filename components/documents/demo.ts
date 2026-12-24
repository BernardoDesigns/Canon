/**
 * "Your company" in the read-only demo (docs/specs/demo-samples.md). The finished company is the same for everyone and comes
 * from the server. Whether this visitor has added its documents is only ever known in their browser tab. No React.
 */
import { documentsClient, type DocumentsClient } from "./client.ts";
import type { Setup } from "./documents.ts";

const KEY = "canon-demo-samples";
const EMPTY: Setup = { state: "empty", answers: false, documents: [], not_compared: null, spent_usd: 0 };

const listeners = new Set<() => void>();
/** Only for a browser that refuses to remember. It lasts until the page is reloaded. */
let addedHere = false;

export function samplesAdded(): boolean {
  try {
    return sessionStorage.getItem(KEY) !== null || addedHere;
  } catch {
    return addedHere;
  }
}

function setAdded(added: boolean) {
  try {
    if (added) sessionStorage.setItem(KEY, "added");
    else sessionStorage.removeItem(KEY);
    addedHere = false;
  } catch {
    addedHere = added;
  }
  listeners.forEach((listener) => listener());
}

export function onSamplesAdded(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Stands in for the real client, so the pages work as in the full app. It only ever reads: nothing about the visitor is sent. */
export function demoDocumentsClient(server: Pick<DocumentsClient, "look"> = documentsClient()): DocumentsClient {
  /** It never changes, so each page asks for it once at most. */
  let finished: Setup | undefined;
  const whole: DocumentsClient["look"] = async () => {
    if (finished) return { ok: true, data: finished };
    const reply = await server.look();
    if (reply.ok) finished = reply.data;
    return reply;
  };
  return {
    look: async () => (samplesAdded() ? whole() : { ok: true, data: EMPTY }),
    async addSamples() {
      const reply = await whole();
      if (reply.ok) setAdded(true);
      return reply;
    },
    async startOver() {
      setAdded(false);
      return { ok: true, data: EMPTY };
    },
    // The demo takes no files, and its page has nowhere to give it one.
    read: async () => ({ ok: true, data: null }),
  };
}
