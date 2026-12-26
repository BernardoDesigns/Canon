"use client";
/**
 * One question at a time, from the press that sends it to what came back. A newer
 * question replaces an older one, whichever of them settles last. Held in `keep`, so that
 * a reply that comes after the page has gone is still there when it is back.
 */
import { useRef, useState, useSyncExternalStore } from "react";
import type { AskInput } from "../../lib/kb/types.ts";
import { useKbClient } from "../providers/KbClientProvider.tsx";
import { createKeep, type Asked, type AskKeep } from "./askKeep.ts";
import { liveFailureOf, outcomeOf, type FailureOf } from "./outcome.ts";
import { pace } from "./watch.ts";

/**
 * `failureFor` says why there's no answer, when the page says it differently from the live page.
 * `kept` is where the request lives. With none, it lives and goes with the page that asks.
 */
export function useAsk(failureFor: FailureOf = (reply, at) => liveFailureOf(reply, at), kept?: AskKeep) {
  const kb = useKbClient();
  const [own] = useState(createKeep);
  const keep = kept ?? own;
  const asked = useSyncExternalStore(keep.subscribe, () => keep.asked, () => null);
  const current = useRef(kb);
  current.current = kb;

  async function send(input: AskInput, outcome: Asked["outcome"]) {
    const ask = ++keep.latestAsk;
    const at = performance.now();
    const about = keep.documents;
    keep.waiting = true;
    keep.putAway = false;
    keep.setAsked({ client: kb, input, waiting: true, outcome, steps: [], about, at });
    const isLatest = () => ask === keep.latestAsk && current.current === kb;
    const steps = pace((step) => {
      if (isLatest() && keep.asked?.waiting) keep.setAsked({ ...keep.asked, steps: [...keep.asked.steps, step] });
    });
    // A lost connection rejects. Every other failure is a result.
    const reply = await kb.ask(input, steps.add).catch(() => null);
    // The steps get their time before an answer. A failure doesn't wait.
    if (reply?.ok) await steps.done();
    // A reply that comes after the company changed is for the other company.
    if (!isLatest()) return;
    keep.waiting = false;
    keep.setAsked({ client: kb, input, waiting: false, outcome: outcomeOf(reply, Date.now(), (reply, at) => failureFor(reply, at, input)), steps: keep.asked?.steps ?? [], about: keep.asked?.about ?? about, at });
  }

  return {
    // Never what another company's client was asked.
    asked: asked?.client === kb ? asked : null,
    ask: (input: AskInput) => send(input, null),
    /** Resends what was asked last. Each request can use up a question, so never two at once. */
    askAgain: () => {
      if (asked && !keep.waiting) send(asked.input, asked.outcome);
    },
  };
}
