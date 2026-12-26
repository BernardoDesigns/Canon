/**
 * Shapes shared by the API routes, the server reader and the browser client.
 * Type-only: importing this file never pulls server code into the browser.
 */
import type { GateState } from "../../auth/gate.ts";
import type { ConflictKind, OpenConflict } from "../../engine/conflicts.ts";
import type { DemoEntry, DemoResponses } from "../../engine/demo.ts";
import type { EvalRun as SavedRun } from "../../engine/eval-run.ts";
import type { EvalScore } from "../../engine/eval-score.ts";
import type { IndexPage, TenantIndex } from "../../engine/indexer.ts";
import type { QuestionKind } from "../../engine/questions.ts";
import type { Answer, Step } from "../../engine/respond.ts";

export type { Answer, ConflictKind, DemoEntry, DemoResponses, EvalScore, IndexPage, OpenConflict, QuestionKind, Step, TenantIndex };

export interface AskInput {
  question: string;
  /** YYYY-MM-DD. Defaults to today (UTC). */
  as_of?: string;
  /** In the read-only demo: play the recorded answer to this question, which is free, instead of asking live. */
  recorded?: boolean;
}

/** One line of a reply that tells its steps: a step as it happens, then the answer or why there is none, with the status it would have had. */
export type AskLine = { step: Step } | { answer: TitledAnswer } | { failed: ApiError & { status: number } };

export const DECISIONS = ["approve", "reject", "override"] as const;
export type DecisionKind = (typeof DECISIONS)[number];

/** What a person says about a wiki page. */
export interface PageReviewInput {
  /** A page id in this tenant, such as `halden-goods/clauses/returns-window@v2`. */
  target: string;
  decision: DecisionKind;
  note?: string | null;
  /** Required for `override`: what the reviewer says the page should say instead. */
  override?: string | null;
}

/** How an open question can be settled: one of its documents is right, the person's own answer, or no answer. */
export const OUTCOMES = ["source", "answer", "close"] as const;
export type Outcome = (typeof OUTCOMES)[number];

/** What a person says about an open question. */
export interface QuestionReviewInput {
  /** The question's id, such as `refund-timing`. */
  question: string;
  outcome: Outcome;
  /** Required for `source`: the path of the document that is right. */
  source?: string | null;
  /** Required for `answer`: the person's own words. */
  answer?: string | null;
  /** Why. Required for `close`. */
  note?: string | null;
}

export type ReviewInput = PageReviewInput | QuestionReviewInput;

/** One line of review/<tenant>/decisions.jsonl. The last one about a page or a question is the one that holds. */
export type Decision = PageDecision | QuestionDecision;

export type QuestionDecision = { at: string; reviewer: string } & Required<QuestionReviewInput>;

export interface PageDecision {
  at: string;
  reviewer: string;
  target: string;
  decision: DecisionKind;
  note: string | null;
  override: string | null;
}

/** A rule an eval question's test names, and what one run did with it. */
export interface NeededRule {
  id: string;
  title: string;
  /** Character for character from the source. */
  quote: string;
  /** On the day the question was asked about. */
  in_force: boolean;
  /** The search gave it to the model. */
  found: boolean;
  /** The answer quoted it. */
  quoted: boolean;
}

/** What tells a search miss from an answer miss. The rules are the ones today's test names, whatever the run's age. */
export interface QuestionTrace {
  /** Empty when the test names no rule. */
  needs: NeededRule[];
  /** Whether the test wants every one of them, or any. */
  needs_all: boolean;
  /** The question, or what it should do, has changed since the run. */
  changed: boolean;
  /** Whether it passed in each live run before this one that asked the same question, oldest first. */
  earlier: boolean[];
}

/** One eval run as the API sends it. A live run is traced, and names the clauses it read and quoted by id. */
export type EvalRun = Omit<SavedRun, "results"> & {
  results: (SavedRun["results"][number] & { trace?: QuestionTrace })[];
  clause_titles?: Record<string, string>;
};

/** `score` is null for a mock run, which can't measure missed handoffs. */
export type EvalRunSummary = Omit<SavedRun, "results"> & { id: string; score: EvalScore | null };

/** Every non-2xx response body. `state` is stable for the app to switch on. */
export interface ApiError {
  state: GateState | "bad_request" | "not_found" | "server_error" | "no_documents" | "still_reading" | "busy" | "too_big";
  error: string;
  /** Seconds to wait before asking again, when the server says so (`rate_limited`, `limit_reached` and `budget_spent`). */
  retry_after_seconds?: number;
}

/** A question the read-only demo has a recorded answer for, and what that answer shows. */
export interface DemoQuestion {
  question: string;
  /** Send this date with the question: a recorded answer exists for this date only. */
  as_of: string;
  /** When the answer was produced. An `as_of` before that day asks about the past. */
  recorded_at: string;
  /** True when the recorded answer hands the question to a person. */
  escalate: boolean;
  /** How many open conflicts the recorded answer lists. */
  conflicts: number;
}

/** An answer as the API sends it, with the wiki's title for each clause it quotes, by clause id. */
export type TitledAnswer = Answer & { clause_titles?: Record<string, string> };

/** One wording of a rule: the exact words, when they hold, and the documents they are in. */
export interface ClauseWording {
  id: string;
  title: string;
  version: number;
  /** Character for character from the source. */
  quote: string;
  effective_from: string;
  /** The last day it held, or null while nothing has replaced it. */
  effective_to: string | null;
  /** Whether it holds today (UTC). */
  in_force: boolean;
  sources: { path: string; title: string }[];
}

/** A clause as someone checking an answer reads it. */
export interface ClauseView extends ClauseWording {
  /** The plain words, written by a model. `[Unverified]` and `[Inference]` are still in it. */
  summary: string;
  /** The policy's title. */
  policy: string | null;
  needs_review: boolean;
  /** The title of the open conflict it is in, or null. */
  conflict: string | null;
  /** How Canon reads that conflict, or null when there is none. Never says which side is right. */
  conflict_kind: ConflictKind | null;
  /** The clause quoting the person's answer that settles that conflict today, or null. This clause's own id when it is that answer. */
  settled_by: string | null;
  /** The wording to compare it with, or null when there is none: another source's, or another version of this clause. */
  other: (ClauseWording & { relation: "disagrees" | "newer" | "older" }) | null;
}

/**
 * One rule in force today, as the Wiki page lists it. The name its clause page opens by is the end of `id`.
 * `conflict` says sources disagree, `needs_review` that a person still has to check it.
 */
export type WikiRule = ClauseView & {
  /** True when an earlier version of the same rule exists. */
  changed: boolean;
  /** The topic pages that list this rule. The compile workflow ties them together, so no quote backs these links. */
  topics: { id: string; title: string }[];
};

/** Something the company's documents leave open, filed by compile for a person to settle. */
export interface OpenQuestion {
  /** Unique within the company, such as `refund-timing`. Never changes. */
  id: string;
  kind: QuestionKind;
  /** The question itself. */
  title: string;
  /** Why it is open, in plain words. */
  note: string;
  /** `unassigned` until a person takes it. */
  owner: string;
  /** Always `open`: a person's decision lives in review/, not here. */
  status: string;
  /** YYYY-MM-DD, the day compile filed it. */
  opened: string;
  /** The documents it comes from. Empty for a gap, which no document covers. */
  sources: { path: string; title: string }[];
  /** The wiki pages it is about. */
  about: { id: string; type: string; title: string }[];
}

/** Added to ask answers in read-only demo mode. */
export interface ReplayInfo {
  /** True when this is a recorded answer; false when the question isn't in the replay set. */
  replayed: boolean;
  /** When the recorded answer was produced (the eval run's start time). */
  recorded_at?: string;
  /** A few questions that do have recorded answers, offered on a miss. */
  suggestions?: string[];
}

