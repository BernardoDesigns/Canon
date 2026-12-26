/** What the public demo says to someone with a question of their own (docs/specs/live-demo.md). No React. */
import type { Result } from "../../lib/kb/client.ts";
import type { AskInput } from "../../lib/kb/types.ts";
import { demoFailureOf, type DemoQuestions } from "./demo.ts";
import { liveFailureOf, type Failure, type Limits } from "./outcome.ts";

const LIMITS: Limits = {
  limit_reached: "You've asked today's 10 questions.",
  budget_spent: "The demo has used today's budget for live answers.",
  live_unavailable: "Live answers aren't working right now.",
};

export const HINT = "Your question goes to Claude, an AI model made by Anthropic. Don't include anything private. You can ask 10 a day.";

/** `whose` is the company's name, or "your company". */
export const leadOf = (whose: string) =>
  `Ask about ${whose}${whose.endsWith("s") ? "'" : "'s"} policies. Canon answers only from its documents, and quotes them.`;

/** Why a question got no answer. A visitor is never asked to sign in, and a recorded answer uses up no question. */
export function visitorFailureOf(reply: Result<unknown> | null, at: number, input?: AskInput): Failure {
  if (input?.recorded) return demoFailureOf(reply, at);
  const failure = liveFailureOf(reply, at, LIMITS);
  return failure.signIn ? demoFailureOf(reply, at) : failure;
}

/** Questions to try: the first different ones that have an answer. */
export const triesOf = ({ first, rest }: DemoQuestions): string[] =>
  [...new Set([...first, ...rest].filter((asked) => !asked.escalate).map(({ question }) => question))].slice(0, 5);
