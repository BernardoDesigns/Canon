/**
 * What stands beside the sign-in form, saved here because nothing about a company can be asked for before signing in:
 * one recorded answer, word for word, and the lines on Halden's books. tests/app/signin.test.ts fails when either one
 * differs from demo/responses.json or the wiki. The record's new words go here then.
 */
import type { TitledAnswer } from "../../lib/kb/types.ts";

export const COMPANY = "Halden Goods, a made-up company";
/** The wiki's title for the document the quote is from. */
export const DOCUMENT = "Shipping and Delivery (web page)";
/** How many rules each of Halden's policies has, in the Wiki's order. */
export const SHELF = [4, 1, 6, 3, 7, 4, 4, 6, 4];

export const ANSWER: TitledAnswer = {
  tenant: "halden-goods",
  question: "Tracking says my package was delivered but it isn't here. What now?",
  as_of: "2026-12-23",
  answer: "Contact Customer Care within 10 days of the delivery date. An investigation will then be opened with the carrier.",
  citations: [
    {
      clause_id: "halden-goods/clauses/lost-packages@v1",
      quote: "If tracking shows your package was delivered but you can't find it, contact Customer Care within 10 days of the delivery date and we will open an investigation with the carrier.",
      source: "raw/halden-goods/2026-11-20/shipping.html",
      sources: ["raw/halden-goods/2026-11-20/shipping.html"],
      effective_from: "2026-04-10",
    },
  ],
  conflicts: [],
  confidence: "high",
  escalate: false,
  escalate_reason: null,
  policy_age_days: 257,
  grounding: { passed: true, attempts: 1, problems: [] },
  usage: {
    input_tokens: 873,
    output_tokens: 195,
    cache_read_input_tokens: 927,
    cache_creation_input_tokens: 0,
    cost_usd: 0.003789,
    batch: false,
  },
  provider: "anthropic",
  model: "claude-sonnet-5-6",
  context_ids: [
    "halden-goods/clauses/lost-packages@v1",
    "halden-goods/clauses/returns-window-transition@v1",
    "halden-goods/clauses/warranty-exclusions@v1",
    "halden-goods/clauses/exchanges@v1",
    "halden-goods/clauses/processing-times@v1",
    "halden-goods/clauses/refund-timing-answer@v1",
    "halden-goods/clauses/warranty-coverage@v1",
    "halden-goods/clauses/gift-cards-cash@v1",
  ],
  clause_titles: {
    "halden-goods/clauses/lost-packages@v1": "Lost or stolen packages",
  },
};
