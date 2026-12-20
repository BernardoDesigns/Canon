/**
 * What the Ask page holds above the page itself (docs/specs/s4b-3-leaving.md), so that leaving it for
 * another page of the company loses nothing: the question that was sent and its reply, which can still
 * arrive while the page is away, and what was in the box and the date field. It lives as long as the
 * company's pages do: a reload, a closed tab and a switch of company start it over. Nothing is saved
 * in browser storage. No React.
 */
import type { KbClient } from "../../lib/kb/client.ts";
import type { AskInput } from "../../lib/kb/types.ts";
import type { Outcome } from "./outcome.ts";

export type Asked = {
  /** The company's client the question went to. */
  client: KbClient;
  input: AskInput;
  waiting: boolean;
  /** What came back. A failure is kept while the same question is asked again. */
  outcome: Outcome | null;
  /** When it was sent, on the browser's own timer (`performance.now()`), which no clock setting moves. */
  at: number;
};

/** The box and the date field as they were left. `date` is the day they hold, which is the last one sent when the field held text it couldn't read. */
type Draft = {
  value: string;
  date: string | null;
  /** What the last press sent, so that asking the same thing again can wait for a change. */
  sent: { value: string; date: string | null; today: string } | null;
};

export function createKeep() {
  const listeners = new Set<() => void>();
  const keep = {
    asked: null as Asked | null,
    draft: null as Draft | null,
    /** The outcome the person has already been shown, so that coming back does not announce it again. */
    seen: null as Outcome | null,
    /** One request at a time, from whichever page asked: the newest one is the one that counts. */
    latestAsk: 0,
    /** The server render (`renderedAt`) the page last had its props from, so that a cached page coming back can be told from a fresh one. */
    renderedAt: undefined as number | undefined,
    waiting: false,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    setAsked(next: Asked | null) {
      keep.asked = next;
      listeners.forEach((listener) => listener());
    },
    /**
     * The server says the person is signed in, on a page whose session had ended: they signed in elsewhere, so the box
     * comes back with the question, not sent. True when it did.
     */
    reopen(signedIn: boolean) {
      if (!signedIn || keep.asked?.outcome?.failure?.signIn !== "signed_out") return false;
      keep.setAsked(null);
      return true;
    },
  };
  return keep;
}

export type AskKeep = ReturnType<typeof createKeep>;
