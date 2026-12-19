"use client";
/**
 * One question at a time, from the press that sends it to what came back. A newer
 * question replaces an older one, whichever of them settles last.
 */
import { useRef, useState } from "react";
import type { AskInput } from "../../lib/kb/types.ts";
import type { KbClient } from "../../lib/kb/client.ts";
import { useKbClient } from "../providers/KbClientProvider.tsx";
import { liveFailureOf, outcomeOf, type FailureOf, type Outcome } from "./outcome.ts";

type Asked = {
  /** The company's client the question went to. */
  client: KbClient;
  input: AskInput;
  waiting: boolean;
  /** What came back. A failure is kept while the same question is asked again. */
  outcome: Outcome | null;
};

/** `failureFor` says why there's no answer, when the page says it differently from the live page. */
export function useAsk(failureFor: FailureOf = liveFailureOf) {
  const kb = useKbClient();
  const [asked, setAsked] = useState<Asked | null>(null);
  const latestAsk = useRef(0);
  const waiting = useRef(false);
  const current = useRef(kb);
  current.current = kb;

  async function send(input: AskInput, kept: Outcome | null) {
    const ask = ++latestAsk.current;
    waiting.current = true;
    setAsked({ client: kb, input, waiting: true, outcome: kept });
    // A lost connection rejects. Every other failure is a result.
    const reply = await kb.ask(input).catch(() => null);
    // A reply that comes after the company changed is for the other company.
    if (ask !== latestAsk.current || current.current !== kb) return;
    waiting.current = false;
    setAsked({ client: kb, input, waiting: false, outcome: outcomeOf(reply, Date.now(), failureFor) });
  }

  return {
    // Never what another company's client was asked.
    asked: asked?.client === kb ? asked : null,
    ask: (input: AskInput) => send(input, null),
    /** Resends what was asked last. Each request can use up a question, so never two at once. */
    askAgain: () => {
      if (asked && !waiting.current) send(asked.input, asked.outcome);
    },
  };
}
