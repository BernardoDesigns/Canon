/**
 * Watching Canon work (docs/sketches/watch-canon-work/): what each step says, how long it stays on the screen, and the line that
 * counts them afterwards. Every number is one the server counted. No React.
 */
import type { Step, TitledAnswer } from "../../lib/kb/types.ts";

/** How long a step stays, so that one that takes no time can be read. */
export const STEP_MS = 600;
/** The most that can hold a finished answer back, however many steps are still to be shown. */
export const MOST_HELD_MS = 1200;

const rules = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "rule" : "rules"}`;
const pickedOf = (steps: readonly Step[]) => steps.findLast((step) => step.step === "pick")?.rules;

/** The answer is written, or has to be written again. "Still working" doesn't cover that. */
export function isNews(steps: readonly Step[]): boolean {
  const now = steps.at(-1);
  return now?.step === "check" || (now?.step === "write" && Boolean(now.failed));
}

/** What the newest step says. */
export function stepText(steps: readonly Step[]): string {
  const now = steps.at(-1);
  switch (now?.step) {
    case "search":
      return `Searching ${rules(now.rules)}`;
    case "pick":
      return now.rules.length ? "Picking the rules that could answer it" : "No rule matched";
    case "write":
      if (now.failed) return `${now.failed === "quote" ? "A quote didn't match" : "The answer didn't pass its check"}. Writing it again.`;
      return `Reading ${rules(pickedOf(steps)?.length ?? 0)} and writing an answer`;
    case "check":
      return "Checking the quotes, word for word";
    default:
      return "";
  }
}

/** The rules Canon picked, and none until it has. */
export const pickedRules = (steps: readonly Step[]) => pickedOf(steps) ?? [];

/** The picked rules the answer doesn't quote, which fold away. */
export const unquoted = (steps: readonly Step[], { citations }: Pick<TitledAnswer, "citations">) =>
  pickedRules(steps).filter(({ id }) => !citations.some(({ clause_id }) => clause_id === id));

/** "39 rules searched, 8 read, 1 quoted". Rules that were picked count as read once an answer was being written from them. Null when nobody was told the steps, as with a recorded answer. */
export function countLine(steps: readonly Step[], { citations }: Pick<TitledAnswer, "citations">): string | null {
  const search = steps.find((step) => step.step === "search");
  if (!search) return null;
  const read = steps.some((step) => step.step === "write") ? pickedRules(steps).length : 0;
  const count = (n: number) => (n ? n.toLocaleString("en-US") : "none");
  return `${rules(search.rules)} searched, ${count(read)} read, ${count(new Set(citations.map((c) => c.clause_id)).size)} quoted`;
}

/**
 * Shows steps one after the other, each for STEP_MS at least. `done` resolves once the last has had its time. By then the
 * answer is here, so the steps that are left share MOST_HELD_MS when they would take longer.
 */
export function pace(show: (step: Step) => void) {
  const queue: Step[] = [];
  let stay = STEP_MS;
  let shownAt = 0;
  /** Runs out when the step on the screen has had its time. */
  let timer: ReturnType<typeof setTimeout> | undefined;
  let finished: (() => void) | undefined;
  const next = () => {
    timer = undefined;
    const step = queue.shift();
    if (!step) return finished?.();
    show(step);
    shownAt = performance.now();
    timer = setTimeout(next, stay);
  };
  return {
    add(step: Step) {
      queue.push(step);
      if (!timer) next();
    },
    done: () =>
      new Promise<void>((resolve) => {
        finished = resolve;
        if (!timer) return resolve();
        const left = STEP_MS - (performance.now() - shownAt);
        stay = Math.min(STEP_MS, (MOST_HELD_MS - left) / queue.length);
      }),
  };
}
