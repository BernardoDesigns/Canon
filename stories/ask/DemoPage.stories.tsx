/**
 * The Ask page in read-only demo mode, inside the real app shell
 * (docs/specs/s4b-1c-demo-page.md), in two steps (docs/specs/ask-two-steps.md). `replies` is what comes back each time a
 * question is sent, in order. Every question after those gets its recorded answer.
 */
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { DemoAsk } from "../../components/ask/DemoAsk.tsx";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { sectionHref } from "../../components/shell/sections.ts";
import type { KbClient } from "../../lib/kb/client.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { Answer, ApiError, AskInput } from "../../lib/kb/types.ts";
import { CLOCK_STOPPED_AT, setClock, stopClock } from "./stopClock.ts";
import { recordedOn } from "../recordedOn.ts";

const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);
const HALDEN = "halden-goods";
const BRIGHTWATER = "brightwater-labs";
const TODAY = recordedOn(HALDEN);
/** Long enough for a test to move the focus first. */
const LATE_MS = 1000;

type ApiFailure = { status: number } & ApiError;
type Reply = ApiFailure | "nothing yet" | "late" | "not in demo";

const SERVER_ERROR: ApiFailure = { status: 502, state: "server_error", error: "Canon couldn't answer this question." };
const RATE_LIMITED: ApiFailure = { status: 429, state: "rate_limited", error: "Too many requests.", retry_after_seconds: 42 };
const SIGNED_OUT: ApiFailure = { status: 401, state: "signed_out", error: "Sign in to use live answers." };
const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

type Args = {
  tenant: string;
  replies: Reply[];
  /** The day the page says it is. Today's recording is the 22nd. */
  today?: string;
  /** What loading the list gets, instead of the recorded questions. */
  listFails?: ApiFailure;
  onAsk: (input: AskInput) => void;
};

/** What the replay sends for a question it has no recording of. */
function notInDemo(tenant: string, { question, as_of }: AskInput): Answer {
  const { answer } = fixtures(tenant).answers[0]!;
  return {
    ...answer,
    question,
    as_of: as_of ?? TODAY,
    answer: null,
    citations: [],
    conflicts: [],
    confidence: "low",
    escalate: true,
    escalate_reason: "This demo replays recorded answers only, and this question isn't one of them. Try one of the suggested questions.",
    policy_age_days: null,
    provider: "replay",
    model: "replay",
  };
}

/** The fixtures' own client, except for how it answers and, when asked, lists the questions. */
function scriptedClient({ tenant, replies, listFails, onAsk }: Args): KbClient {
  const recorded = fixtureClient(tenant);
  const left = [...replies];
  return {
    ...recorded,
    demoQuestions: () => (listFails ? Promise.resolve({ ok: false, ...listFails }) : recorded.demoQuestions()),
    ask: (input) => {
      onAsk(input);
      const reply = left.shift();
      if (!reply) return recorded.ask(input);
      if (reply === "nothing yet") return new Promise(() => {});
      if (reply === "late") return new Promise((resolve) => setTimeout(() => resolve(recorded.ask(input)), LATE_MS));
      if (reply === "not in demo") return Promise.resolve({ ok: true, data: notInDemo(tenant, input) });
      return Promise.resolve({ ok: false, ...reply });
    },
  };
}

function DemoPage(args: Args) {
  const [client] = useState(() => scriptedClient(args));
  const company = fixtures(args.tenant).tenant;
  return (
    <KbClientProvider client={client}>
      <AskKeepProvider company={args.tenant}>
        <AppShell tenants={COMPANIES} tenant={args.tenant}>
          <DemoAsk company={company} companies={COMPANIES} today={args.today ?? recordedOn(args.tenant)} />
        </AppShell>
      </AskKeepProvider>
    </KbClientProvider>
  );
}

const meta: Meta<Args> = {
  title: "Ask/Demo page",
  parameters: { layout: "fullscreen" },
  args: { tenant: HALDEN, replies: [], onAsk: fn() },
  argTypes: { replies: { control: false }, listFails: { control: false } },
  render: (args) => <DemoPage {...args} />,
};
export default meta;
type Story = StoryObj<Args>;

const at = (tenant: string, story: Story = {}): Story => ({
  ...story,
  args: { tenant, ...story.args },
  parameters: { kb: { tenant }, nextjs: { appDirectory: true, navigation: { pathname: sectionHref(tenant, "ask") } } },
});

/** Picks the first question whose name starts with these words. */
const pick = (question: string) => async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const canvas = within(canvasElement);
  const button = (await canvas.findAllByRole("button", { name: new RegExp(`^${escaped(question)}`) }))[0]!;
  await userEvent.click(button);
};

const REFUND = "How long does it take to get my refund after you receive my return?";
/** The same words are recorded for November 22 too, before a person answered. */
const REFUND_TODAY = `${REFUND} As of December 23, 2026`;
const RETURNS = "How many days do I have to return something?";
const GIFT_CARD = "Can I return a gift card?";

/** The list, before anything is picked. */
export const Ready = at(HALDEN);

export const BrightwaterReady = at(BRIGHTWATER);

export const ListError = at(HALDEN, { args: { listFails: SERVER_ERROR } });

export const AnswerLoading = at(HALDEN, { args: { replies: ["nothing yet"] }, play: pick(REFUND_TODAY) });

export const Answered = at(HALDEN, {
  play: async (context) => {
    await pick(REFUND_TODAY)(context);
    const result = await within(context.canvasElement).findByRole("group", { name: /^(Answer to|Result)/ });
    await waitFor(() => expect(result).toHaveFocus());
  },
});

export const AnsweredPastDate = at(HALDEN, {
  play: async (context) => {
    const canvas = within(context.canvasElement);
    await userEvent.click(await canvas.findByRole("button", { name: `${RETURNS} As of January 10, 2026` }));
    await expect(context.args.onAsk).toHaveBeenCalledWith({ question: RETURNS, as_of: "2026-01-10" });
  },
});

/** Recorded on the day it answers for, but not today: the note says "that day", so the date shows once. */
export const RecordedSameDay = at(HALDEN, { args: { today: "2027-01-05" }, play: pick(REFUND_TODAY) });

/** Recorded on a later day than the one it answers for: the note names the day it was recorded. */
export const RecordedOnAnotherDay = at(HALDEN, {
  play: async ({ canvasElement }) => {
    await userEvent.click(await within(canvasElement).findByRole("button", { name: `${RETURNS} As of January 10, 2026` }));
  },
});

/** Back at the list: nothing else shows, and the question picked has the focus. */
export const BackOnTheList = at(HALDEN, {
  play: async (context) => {
    await pick(REFUND_TODAY)(context);
    const canvas = within(context.canvasElement);
    await userEvent.click(await canvas.findByRole("button", { name: "All questions" }));
    await waitFor(() => expect(canvas.getByRole("button", { name: REFUND_TODAY })).toHaveFocus());
  },
});

/** The same question picked again opens the answer already there. One request went out. */
export const SameQuestionAgain = at(HALDEN, {
  play: async (context) => {
    await BackOnTheList.play!(context as never);
    await pick(REFUND_TODAY)(context);
    await within(context.canvasElement).findByRole("group", { name: /^Answer to/ });
    await expect(context.args.onAsk).toHaveBeenCalledTimes(1);
  },
});

export const HandedOff = at(HALDEN, { play: pick(GIFT_CARD) });

export const BrightwaterAnswered = at(BRIGHTWATER, { play: pick("How many PTO days do I get a year?") });

export const NotInDemo = at(HALDEN, { args: { replies: ["not in demo"] }, play: pick(REFUND_TODAY) });

export const Failed = at(HALDEN, { args: { replies: [SERVER_ERROR] }, play: pick(REFUND_TODAY) });

/** "Ask again" finds the demo has ended: the same button, with the focus, now says "Reload page". */
export const FailedThenEnded = at(HALDEN, {
  args: { replies: [SERVER_ERROR, SIGNED_OUT] },
  play: async (context) => {
    await pick(REFUND_TODAY)(context);
    const button = await within(context.canvasElement).findByRole("button", { name: "Ask again" });
    button.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(button).toHaveAccessibleName("Reload page"));
    await expect(button).toHaveFocus();
  },
});

export const EndedOnQuestion = at(HALDEN, { args: { replies: [SIGNED_OUT] }, play: pick(REFUND_TODAY) });

/** "Ask again" sends the same question and date again. */
export const AskAgain = at(HALDEN, {
  args: { replies: [SERVER_ERROR] },
  play: async (context) => {
    await pick(REFUND_TODAY)(context);
    await userEvent.click(await within(context.canvasElement).findByRole("button", { name: "Ask again" }));
    await waitFor(() => expect(context.args.onAsk).toHaveBeenCalledTimes(2));
    await expect(context.args.onAsk).toHaveBeenNthCalledWith(2, { question: REFUND, as_of: TODAY });
  },
});

/** No question can be picked while "Ask again" counts down. */
export const Disabled = at(HALDEN, { args: { replies: [RATE_LIMITED] }, beforeEach: stopClock, play: pick(REFUND_TODAY) });

export const DisabledWaitOver = at(HALDEN, {
  args: { replies: [RATE_LIMITED] },
  beforeEach: stopClock,
  play: async (context) => {
    await pick(REFUND_TODAY)(context);
    const questions = within(context.canvasElement).getByRole("group", { name: "Suggested questions" }).querySelectorAll("li button");
    await waitFor(() => expect(questions[0]).toBeDisabled());
    setClock(CLOCK_STOPPED_AT + (RATE_LIMITED.retry_after_seconds ?? 0) * 1000);
    await waitFor(() => expect(questions[0]).toBeEnabled());
  },
});

/** The answer comes a second after the pick. The tests move on, or don't, in between. */
export const AnswerLate = at(HALDEN, { args: { replies: ["late"] } });

/** The pointer is put over a question by whoever takes the screenshot. */
export const Hover = at(HALDEN);

export const Focus = at(HALDEN, {
  play: async ({ canvasElement }) => {
    const first = (await within(canvasElement).findAllByRole("button", { name: new RegExp(`^${escaped(RETURNS)}`) }))[0]!;
    first.focus();
    await expect(first).toHaveFocus();
  },
});
