/**
 * Auth gate limits (plan section 7.2). Pinned here, like the model limits in
 * engine/models/config.ts, so changing one is a deliberate, reviewed edit.
 */

/** Live questions one signed-in person can ask per UTC day. */
export const QUESTIONS_PER_USER_PER_DAY = 25;

/** Requests one IP address can make to the gated API routes per minute. A second layer under the per-person cap. */
export const IP_REQUESTS_PER_MINUTE = 20;

/** How long an email sign-in link stays valid, in seconds. */
export const EMAIL_LINK_MAX_AGE_S = 10 * 60;

/** Live questions one visitor to the public demo can ask per UTC day. */
export const QUESTIONS_PER_VISITOR_PER_DAY = 10;

/** The most the public demo may spend on live questions per UTC day, in USD. CANON_DAILY_BUDGET_USD can lower it, never raise it. */
export const DEMO_DAILY_BUDGET_USD = 2;

/** The dearest question the demo can be asked, in USD: the longest prompt and the longest reply, at what is set aside for them. With less than this left, the page says the money is gone. */
export const DEAREST_QUESTION_USD = 0.08;
