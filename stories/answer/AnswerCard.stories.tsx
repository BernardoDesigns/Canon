/**
 * The answer card, one story per state in docs/specs/s4a-answer-card.md.
 *
 * Answers are recorded ones from the fixtures wherever one exists. An answer no
 * run has produced is named `handMade...`. "Today" is 2026-11-22 in every story,
 * and the newest recorded answers are shown as if they were asked that day.
 */
import { WarningAlt } from "@carbon/icons-react";
import { Tag } from "@carbon/react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { expect, userEvent, within } from "storybook/test";
import { AnswerCard } from "../../components/answer/AnswerCard.tsx";
import { fixtures } from "../../lib/kb/fixtures/index.ts";
import type { Answer, OpenConflict } from "../../lib/kb/types.ts";
import { clauseHref } from "../../components/clause/clause.ts";
import { settledAnswer } from "../settled.ts";
import { recordedAnswer } from "../recordedOn.ts";
import { UNBREAKABLE_TITLE } from "./hand-made.ts";
import fallback from "./fallback.module.scss";

const TODAY = "2026-11-22";

const recorded = (tenant: string, question: string, asOf = TODAY) => recordedAnswer(tenant, question, TODAY, asOf);

const freeShipping = recorded("halden-goods", "Is shipping free?");
const returnDays = recorded("halden-goods", "How many days do I have to return something?");
const refundTiming = recorded("halden-goods", "How long does it take to get my refund after you receive my return?");
const priceMatch = recorded("halden-goods", "Do you price match other stores?");

const NO_USAGE: Answer["usage"] = { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, cost_usd: 0, batch: false };

const handMadeMockAnswer: Answer = {
  ...freeShipping,
  answer: `Shipping: "${freeShipping.citations[0]?.quote}"`,
  confidence: "medium",
  provider: "mock",
  model: "mock",
  usage: NO_USAGE,
};

const handMadeFutureAnswer: Answer = { ...freeShipping, as_of: "2027-03-01" };

/**
 * No recorded answer cites both sides of a conflict and a third clause. The
 * quotes are recorded ones, word for word. The answer's first sentence is added.
 */
const handMadeMixedAnswer: Answer = {
  ...refundTiming,
  answer: `Items may be returned within 14 days of delivery. ${refundTiming.answer}`,
  citations: [...refundTiming.citations.slice(0, 1), ...returnDays.citations.slice(0, 1), ...refundTiming.citations.slice(1)],
};

/** No recorded answer cites one side of a conflict. The quote is a recorded one, word for word, and the answer is written by hand. */
const handMadeOneSideAnswer: Answer = {
  ...refundTiming,
  answer: "Refunds are issued within 5 days of receiving your return.",
  citations: refundTiming.citations.slice(1),
};

/** Not a conflict in the wiki: made up, between three real clauses, two of which the answer below cites. */
const handMadeConflict: OpenConflict = {
  id: "halden-goods/conflicts/hand-made",
  title: "Return window: refund vs exchange",
  kind: "two-views",
  between: ["halden-goods/clauses/returns-window@v2", "halden-goods/clauses/exchanges@v1", "halden-goods/clauses/refund-timing-terms@v1"],
};

/** The recorded refund answer with its conflict title cut down to one with no colon. Made up. */
const handMadeNoColonAnswer: Answer = {
  ...refundTiming,
  conflicts: refundTiming.conflicts.map((conflict) => ({ ...conflict, title: "Refund timing differs between the terms and the shipping page" })),
};

/** The recorded refund answer with a made-up conflict title that has nothing in it to break at but its own letters. */
const handMadeUnbreakableAnswer: Answer = {
  ...refundTiming,
  conflicts: refundTiming.conflicts.map((conflict) => ({ ...conflict, title: UNBREAKABLE_TITLE })),
};

/** No recorded answer lists more than one conflict. The quotes are recorded ones, word for word. */
const handMadeSeveralConflictsAnswer: Answer = { ...handMadeMixedAnswer, conflicts: [...refundTiming.conflicts, handMadeConflict] };

const PAST = "2026-01-10";

/** The recorded answer's clauses, less the ones that weren't in force yet. */
const inForceThen = new Set(
  fixtures("halden-goods")
    .index.pages.filter((p) => p.effective_from && p.effective_from <= PAST && (!p.effective_to || p.effective_to >= PAST))
    .map((p) => p.id),
);
const handMadePastEscalation: Answer = { ...priceMatch, as_of: PAST, context_ids: priceMatch.context_ids.filter((id) => inForceThen.has(id)) };

const handMadeFailedCheck: Answer = {
  ...priceMatch,
  question: returnDays.question,
  escalate_reason: "The answer could not be grounded in the source clauses, so it was handed to a person.",
  grounding: { passed: false, attempts: 2, problems: [`Quote from ${returnDays.citations[0]?.clause_id} is not verbatim: "Return it within two weeks."`] },
  context_ids: returnDays.context_ids,
};

const handMadeDailyBudget: Answer = {
  ...priceMatch,
  question: returnDays.question,
  escalate_reason: "Canon has used its daily budget for live answers. It resets at midnight UTC. Until then, a person needs to answer this.",
  grounding: { passed: false, attempts: 0, problems: [] },
  usage: NO_USAGE,
};

const handMadeNotInDemo: Answer = {
  ...priceMatch,
  question: "Do you deliver on weekends?",
  escalate_reason: "This demo replays recorded answers only, and this question isn't one of them. Try one of the suggested questions.",
  grounding: { passed: true, attempts: 0, problems: [] },
  usage: NO_USAGE,
  provider: "replay",
  model: "replay",
  context_ids: [],
};

const meta: Meta<typeof AnswerCard> = {
  title: "Answer/Answer card",
  component: AnswerCard,
  parameters: { layout: "fullscreen" },
  args: { today: TODAY },
  decorators: [
    (Story) => (
      <div style={{ background: "var(--canon-color-page)", padding: "var(--canon-space-page-padding)" }}>
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof AnswerCard>;

/** Replaces the clipboard for one story, so what it does doesn't depend on the browser's permission. */
const withClipboard = (writeText: () => Promise<void>) => () => {
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  return () => Reflect.deleteProperty(navigator, "clipboard");
};

const pressCopy = async (canvasElement: HTMLElement, message: RegExp) => {
  const canvas = within(canvasElement);
  canvas.getByRole("button", { name: "Copy for a person" }).click();
  // Inside the status region: the card also holds unseen copies of both messages, for their height.
  await expect(await within(canvas.getByRole("status")).findByText(message)).toBeVisible();
};

export const Answered: Story = { args: { answer: freeShipping } };

export const AnsweredMultipleCitations: Story = { args: { answer: recorded("halden-goods", "What's the warranty on a dining table?") } };

export const AnsweredSourcesDisagree: Story = { args: { answer: refundTiming } };

export const AnsweredAnotherSourceDisagrees: Story = {
  name: "Answered Another Source Disagrees (hand-made)",
  args: { answer: handMadeOneSideAnswer },
};

export const AnsweredSeveralConflicts: Story = {
  name: "Answered Several Conflicts (hand-made)",
  args: { answer: handMadeSeveralConflictsAnswer },
};

/** A person's answer quoted alone, with the documents that still disagree under it. */
export const AnsweredSettled: Story = { name: "Answered Settled By A Person (hand-made)", args: { answer: settledAnswer, today: settledAnswer.as_of } };

/** As on the Ask page, where every name opens its clause. */
export const AnsweredSettledLinks: Story = {
  name: "Answered Settled By A Person, With Links (hand-made)",
  args: {
    ...AnsweredSettled.args,
    links: {
      href: (id) => clauseHref("halden-goods", id),
      opened: null,
      onOpen: (_, e) => e.preventDefault(),
      panel: { open: null, swap: () => {}, close: () => {}, asPage: () => {} },
    },
  },
};

/** One answer that settles two disagreements, one of them between three clauses. */
export const AnsweredSettledTwice: Story = {
  name: "Answered Settled Two Disagreements (hand-made)",
  args: {
    ...AnsweredSettled.args,
    answer: { ...settledAnswer, conflicts: [...settledAnswer.conflicts, { ...handMadeConflict, title: UNBREAKABLE_TITLE, settled_by: settledAnswer.citations[0]!.clause_id }] },
  },
};

export const AnsweredConflictTitleWithNoColon: Story = {
  name: "Answered Conflict Title With No Colon (hand-made)",
  args: { answer: handMadeNoColonAnswer },
};

export const AnsweredConflictTitleUnbreakable: Story = {
  name: "Answered Conflict Title Unbreakable (hand-made)",
  args: { answer: handMadeUnbreakableAnswer },
};

/** The tag by the fallback mixin alone, with the no-colon title, so it wraps at 375. Made up, like that title. */
export const ConflictingTagFallback: Story = {
  name: "Conflicting Tag Fallback (hand-made)",
  args: { answer: handMadeNoColonAnswer },
  render: () => (
    <Tag className={fallback.tag} type="outline" renderIcon={WarningAlt}>
      Conflicting: {handMadeNoColonAnswer.conflicts[0]?.title}
    </Tag>
  ),
};

/** Not a state of its own in the SPEC: conflicting quotes next to one that isn't. */
export const AnsweredMixedQuotes: Story = {
  name: "Answered Mixed Quotes (hand-made)",
  args: { answer: handMadeMixedAnswer },
};

/** Also the longest source path in the fixtures. */
export const AnsweredMediumConfidence: Story = { args: { answer: recorded("brightwater-labs", "Can I work from Portugal for a few weeks?") } };

export const AnsweredOldPolicy: Story = { args: { answer: returnDays } };

export const AnsweredMock: Story = { args: { answer: handMadeMockAnswer } };

export const ExplainabilityOpen: Story = {
  args: { answer: returnDays },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "AI How this was made" }));
    await expect(canvas.getByText("claude-sonnet-5-5")).toBeVisible();
  },
};

export const AsOfPastDate: Story = { args: { answer: recorded("halden-goods", returnDays.question, PAST) } };

export const AsOfFutureDate: Story = { args: { answer: handMadeFutureAnswer } };

export const EscalatedNoClause: Story = { args: { answer: priceMatch } };

/** Not a state of its own in the SPEC: the as-of label, on an escalated card. */
export const EscalatedAsOfPastDate: Story = { args: { answer: handMadePastEscalation } };

export const EscalatedFailedCheck: Story = { args: { answer: handMadeFailedCheck } };

export const EscalatedDailyBudget: Story = { args: { answer: handMadeDailyBudget } };

export const EscalatedNotInDemo: Story = { args: { answer: handMadeNotInDemo } };

export const Copied: Story = {
  args: { answer: priceMatch },
  beforeEach: withClipboard(() => Promise.resolve()),
  play: ({ canvasElement }) => pressCopy(canvasElement, /^Copied/),
};

export const CopyBlocked: Story = {
  args: { answer: priceMatch },
  beforeEach: withClipboard(() => Promise.reject(new DOMException("Not allowed", "NotAllowedError"))),
  play: ({ canvasElement }) => pressCopy(canvasElement, /^Copying is blocked/),
};

/** The pointer is put over the AI label by whoever takes the screenshot. */
export const Hover: Story = { args: { answer: freeShipping } };

export const Focus: Story = {
  args: { answer: freeShipping },
  play: async ({ canvasElement }) => {
    // The line that opens the sources comes first.
    await userEvent.tab();
    await userEvent.tab();
    await expect(within(canvasElement).getByRole("button", { name: "AI How this was made" })).toHaveFocus();
  },
};
