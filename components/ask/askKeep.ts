/**
 * What the Ask page holds above the page itself (docs/specs/s4b-3-leaving.md), so that leaving it for
 * another page of the company loses nothing: the question that was sent and its reply, which can still
 * arrive while the page is away, and what was in the box and the date field. It lives as long as the
 * company's pages do: a reload, a closed tab and a switch of company start it over. Nothing is saved
 * in browser storage. No React.
 */
import type { KbClient } from "../../lib/kb/client.ts";
import type { AskInput, Step } from "../../lib/kb/types.ts";
import type { Setup } from "../documents/documents.ts";
import type { Failure, Outcome } from "./outcome.ts";
import { newest, type Render } from "./serverRender.ts";

export type Asked = {
  /** The company's client the question went to. */
  client: KbClient;
  input: AskInput;
  waiting: boolean;
  /** What came back. A failure is kept while the same question is asked again. */
  outcome: Outcome | null;
  /** What Canon has done so far, as far as it has been shown. Empty when it wasn't told. */
  steps: readonly Step[];
  /** What the documents held when it was sent, as far as was known. */
  about?: string | null;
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

/** What the person is doing when the documents are heard of: adding some, reading an answer (or waiting for it), or neither. */
type Person = "adding" | "reading" | "elsewhere";

export function createKeep() {
  const listeners = new Set<() => void>();
  const keep = {
    asked: null as Asked | null,
    draft: null as Draft | null,
    /** The answer is there but the person went back to the question (docs/specs/ask-two-steps.md). */
    putAway: false,
    /** The outcome the person has already been shown, so that coming back does not announce it again. */
    seen: null as Outcome | null,
    /** The step of Canon's work that was announced last, so that coming back says only what is new. */
    saidStep: "",
    /** The recorded question picked from the list, whose answer `asked` holds. */
    picked: null as { question: string; as_of: string; recorded_at: string } | null,
    /** Why no question can be asked for now, kept while a recorded answer is read. */
    stopped: null as Failure | null,
    /** The one that was announced, so that coming back does not announce it again. */
    toldLimit: null as Failure | null,
    setStopped(next: Failure | null) {
      keep.stopped = next;
      listeners.forEach((listener) => listener());
    },
    /** The quote opened from the answer, and how far below the top of the screen it stood. `back` is set by "Back to your answer", the only way back that moves the focus. */
    opened: null as { clause: string; top: number; back: boolean } | null,
    /** The way back from a clause opened on the Wiki or in Review, until the Ask page is next shown. */
    from: null as { label: string; href: string } | null,
    /** The policy last seen on a wide screen, in the Graph view or on the Wiki, so that the Wiki opens on it whichever way the person goes back. */
    policy: null as string | null,
    /** How many rules each policy has, for the shelf on every page, so that it is asked for once and not on every page. */
    shelf: null as number[] | null,
    /** Goes from the open answer back to its question. Null while no answer is on the screen. */
    toQuestion: null as (() => void) | null,
    /** One request at a time, from whichever page asked: the newest one is the one that counts. */
    latestAsk: 0,
    /** The newest render of the page the server has made, so that an older copy of it, which Back brings, is never believed over it. */
    render: undefined as Render | undefined,
    /** Whether a check of the session is out, so that a page that is put up again meanwhile doesn't send a second one. */
    checking: false,
    waiting: false,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    setAsked(next: Asked | null) {
      keep.asked = next;
      listeners.forEach((listener) => listener());
    },
    setPutAway(next: boolean) {
      keep.putAway = next;
      listeners.forEach((listener) => listener());
    },
    /** What a person's own documents held when they were last seen, and "" with none. Null until then. */
    documents: null as string | null,
    /** Where a person's own company stood when a page last looked, so that the next one needn't wait to show. */
    setup: null as Setup | null,
    /** When that was, by the computer's clock. */
    setupAt: 0,
    sawSetup(setup: Setup | null) {
      Object.assign(keep, { setup, setupAt: Date.now() });
    },
    /** Whether they were being read when last seen, so that an answer may be from before without the page knowing yet. */
    changing: false,
    /** Goes up when they changed, so that the shelf asks again. */
    company: 0,
    /**
     * Hears what the documents hold now, and whether more are being read. An answer from before they changed isn't the
     * answer any more: its question goes back in the box, not sent. While the person is reading one, or waiting for it, it
     * stays, and is let go of at the next page.
     */
    documentsAre(now: string, changing = false, person: Person = "adding") {
      const { documents: before, asked } = keep;
      keep.changing = changing;
      // Coming back to Ask from adding documents shows the question, and not an answer that may be old.
      if (changing && person === "adding" && asked?.outcome?.answer) keep.putAway = true;
      if (changing && before !== null) return;
      keep.documents = now;
      if (before === null) {
        if (asked) asked.about ??= now;
        return;
      }
      const isOld = asked !== null && (asked.about ?? before) !== now;
      if (before === now && (!isOld || person === "reading")) return;
      if (before !== now) Object.assign(keep, { setup: null, policy: null, shelf: now ? null : [], company: keep.company + 1 });
      if (asked) asked.about ??= before;
      if (!asked || (isOld && person !== "reading")) {
        const question = keep.draft?.value || asked?.input.question;
        keep.latestAsk++;
        Object.assign(keep, { asked: null, putAway: false, seen: null, opened: null, from: null });
        keep.draft = now && question ? { value: question, date: keep.draft?.date ?? null, sent: null } : null;
      }
      listeners.forEach((listener) => listener());
    },
    /**
     * The page's render, from the server at `at`. It is believed if it is newer than any seen, and then it is the one kept.
     * With no time to tell by, it is believed. True when it is.
     */
    accept(at: number | undefined, signedIn: boolean) {
      if (at === undefined) return true;
      const { render, isNew } = newest(keep.render, at, signedIn);
      if (isNew) keep.render = render;
      return isNew;
    },
    /** The session was over and the person is signed in again: the box comes back with the question, not sent. */
    reopen() {
      if (keep.asked?.outcome?.failure?.signIn === "signed_out") keep.setAsked(null);
    },
    /**
     * Asks `check` whether the person is signed in now, once at a time. Only a clear yes changes anything, and then the
     * session is taken as open until the server makes the page again. A no, an error and a slow answer leave it all as it is.
     */
    async confirmSignedIn(check: () => Promise<boolean>) {
      if (keep.checking) return;
      keep.checking = true;
      const yes = await check().catch(() => false);
      keep.checking = false;
      if (!yes) return;
      if (keep.render) keep.render = { ...keep.render, signedIn: true };
      keep.reopen();
      listeners.forEach((listener) => listener());
    },
  };
  return keep;
}

export type AskKeep = ReturnType<typeof createKeep>;
