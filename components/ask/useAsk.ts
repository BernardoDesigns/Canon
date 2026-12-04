"use client";
/**
 * One question at a time, from the press that sends it to what came back. A newer
 * question replaces an older one, whichever of them settles last.
 */
import { useRef, useState } from "react";
import type { AskInput } from "../../lib/kb/types.ts";
import { useKbClient } from "../providers/KbClientProvider.tsx";
import { outcomeOf, type FailureOf, type Outcome } from "./outcome.ts";

type Asked = {
  input: AskInput;
  waiting: boolean;
  /** What came back. A failure is kept while the same question is asked again. */
  outcome: Outcome | null;
};

/** `failureFor` says why there's no answer, when the demo says it differently. */
export function useAsk(failureFor?: FailureOf) {
  const kb = useKbClient();
  const [asked, setAsked] = useState<Asked | null>(null);
  const latestAsk = useRef(0);
  const waiting = useRef(false);

  async function send(input: AskInput, kept: Outcome | null) {
    const ask = ++latestAsk.current;
    waiting.current = true;
    setAsked({ input, waiting: true, outcome: kept });
    // A lost connection rejects. Every other failure is a result.
    const reply = await kb.ask(input).catch(() => null);
    if (ask !== latestAsk.current) return;
    waiting.current = false;
    setAsked({ input, waiting: false, outcome: outcomeOf(reply, Date.now(), failureFor) });
  }

  return {
    asked,
    ask: (input: AskInput) => send(input, null),
    /** Resends what was asked last. Each request can use up a question, so never two at once. */
    askAgain: () => {
      if (asked && !waiting.current) send(asked.input, asked.outcome);
    },
  };
}
