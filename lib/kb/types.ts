/**
 * Shapes shared by the API routes, the server reader and the browser client.
 * Type-only: importing this file never pulls server code into the browser.
 */
import type { EvalRun } from "../../engine/eval-run.ts";
import type { IndexPage, TenantIndex } from "../../engine/indexer.ts";
import type { Answer } from "../../engine/respond.ts";

export type { Answer, EvalRun, IndexPage, TenantIndex };

export interface AskInput {
  question: string;
  /** YYYY-MM-DD. Defaults to today (UTC). */
  as_of?: string;
}

export const DECISIONS = ["approve", "reject", "override"] as const;
export type DecisionKind = (typeof DECISIONS)[number];

export interface ReviewInput {
  /** A page id in this tenant, such as `halden-goods/clauses/returns-window@v2`. */
  target: string;
  decision: DecisionKind;
  note?: string | null;
  /** Required for `override`: what the reviewer says the page should say instead. */
  override?: string | null;
}

/** One line of review/<tenant>/decisions.jsonl. */
export interface Decision {
  at: string;
  reviewer: string;
  target: string;
  decision: DecisionKind;
  note: string | null;
  override: string | null;
}

export type EvalRunSummary = Omit<EvalRun, "results"> & { id: string };

/** Every non-2xx response body. `state` is stable for the app to switch on. */
export interface ApiError {
  state: "rate_limited" | "signed_out" | "not_allowed" | "unknown_tenant" | "limit_reached" | "bad_request" | "not_found";
  error: string;
}
