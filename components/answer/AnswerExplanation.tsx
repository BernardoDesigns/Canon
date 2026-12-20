"use client";
/**
 * Carbon's AI label and the popover behind it: how an answer was made, from the
 * answer's own record. Carbon opens it by mouse, touch or keyboard.
 */
import { AILabel, AILabelContent } from "@carbon/react";
import type { TitledAnswer } from "../../lib/kb/types.ts";
import { quoteName } from "../clause/clause.ts";
import { groundingText, longDate } from "./answer.ts";
import styles from "./answer.module.scss";

const count = new Intl.NumberFormat("en-US");
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 4 });

export function AnswerExplanation({ answer }: { answer: TitledAnswer }) {
  const { provider, model, grounding, confidence, as_of, usage, context_ids } = answer;
  const tokensIn = usage.input_tokens + usage.cache_read_input_tokens + usage.cache_creation_input_tokens;
  const facts: Record<string, string[]> = {
    Model: [provider === "mock" ? "Mock answer, no model was called" : model],
    "Grounding check": [groundingText(grounding)],
    Confidence: [confidence.charAt(0).toUpperCase() + confidence.slice(1)],
    "As of": [longDate(as_of)],
    Tokens: [`${count.format(tokensIn)} in, ${count.format(usage.output_tokens)} out`],
    Cost: [usd.format(usage.cost_usd)],
    // Named as the quotes name them, so one clause never has two names on one card.
    "Clauses given": context_ids.length > 0 ? context_ids.map((id) => quoteName(id, answer.clause_titles)) : ["None"],
  };
  // Anchored under the label rather than auto-aligned: Carbon's auto-aligned
  // popover is fixed to the screen, so a tall one can't be scrolled into view.
  // The list is focusable so Escape still closes after a click inside it.
  return (
    <AILabel className={styles.aiLabel} textLabel="How this was made" align="bottom-end" autoAlign={false}>
      <AILabelContent>
        <dl className={styles.facts} tabIndex={-1}>
          {Object.entries(facts).map(([term, values]) => (
            <div key={term}>
              <dt className={styles.label}>{term}</dt>
              {values.map((value) => <dd key={value}>{value}</dd>)}
            </div>
          ))}
        </dl>
      </AILabelContent>
    </AILabel>
  );
}
