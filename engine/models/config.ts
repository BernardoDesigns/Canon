/**
 * The one place the responder's model and limits are set (plan section 7.1).
 * Changing the model is a deliberate edit here, reviewed in a pull request.
 * Tests fail if MODEL changes or another model id appears anywhere in engine/.
 */
export const MODEL = "claude-sonnet-5-6" as const;

/** Most tokens one reply may use. Sonnet 5.6 can think before it answers, and its thinking counts here too. */
export const MAX_OUTPUT_TOKENS = 2000;

/** Most tokens of retrieved clause text sent with one question. */
export const MAX_CONTEXT_TOKENS = 8000;

/** One retry after a failed grounding check, then escalate. Never more. */
export const MAX_RETRIES = 1;

/** Identical questions within this window reuse the first answer instead of calling again. */
export const DEDUPE_WINDOW_MS = 30_000;

/** How long one model call may take before it is given up, in milliseconds. */
export const REQUEST_TIMEOUT_MS = 60_000;

/**
 * Reading one document (Phase 3b): the longest text sent, the longest reply (thinking included)
 * and how long it may take. A document that is nothing but rules comes back longer than it went in, so the text is kept
 * to about ten pages: more would fill the reply, cost its full price and give nothing.
 */
export const MAX_DOCUMENT_CHARS = 24_000;
export const READ_MAX_OUTPUT_TOKENS = 16_000;
export const READ_TIMEOUT_MS = 4 * 60_000;

/** Comparing the documents (Phase 3b): the longest reply (thinking included) and how long it may take. */
export const COMPARE_MAX_OUTPUT_TOKENS = 4_000;
export const COMPARE_TIMEOUT_MS = 2 * 60_000;

/** The answer schema's share of a prompt, in tokens, for cost estimates. */
export const SCHEMA_TOKENS = 600;

/** Default daily spend ceiling in USD, overridden by CANON_DAILY_BUDGET_USD. */
export const DEFAULT_DAILY_BUDGET_USD = 2;

/** Ask for confirmation before a live eval run estimated above this, in USD. */
export const EVAL_CONFIRM_ABOVE_USD = 1;

/**
 * Claude Sonnet 5.6 list prices in USD per million tokens
 * (platform.claude.com/docs/en/about-claude/pricing, checked 2026-12-23).
 * The Batch API halves input and output.
 */
export const PRICE_PER_MTOK = {
  input: 2,
  output: 10,
  cacheWrite: 2.5,
  cacheRead: 0.1,
} as const;
export const BATCH_DISCOUNT = 0.5;
