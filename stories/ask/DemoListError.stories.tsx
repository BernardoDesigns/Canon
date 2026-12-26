/**
 * The demo's list when it fails to load, one story per reason
 * (docs/specs/s4b-1c-demo-page.md). `replies` is what comes back each time the list
 * loads, in order. Every load after those gets the recorded questions.
 */
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState, type ComponentProps } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { DemoList as List, useDemoQuestions } from "../../components/ask/DemoList.tsx";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import type { KbClient } from "../../lib/kb/client.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { ApiError, DemoQuestion, EvalRun } from "../../lib/kb/types.ts";
import { CLOCK_STOPPED_AT, setClock, stopClock } from "./stopClock.ts";

const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);
const HALDEN = "halden-goods";

type Failed = { status: number } & ApiError;
type Reply = Failed | "connection lost" | "nothing yet" | "no questions" | "not a list" | "the questions, late";
/** Long enough for a test to move the focus first. */
const LATE_MS = 1000;

const SERVER_ERROR: Failed = { status: 502, state: "server_error", error: "Canon couldn't list the questions." };
const RATE_LIMITED: Failed = { status: 429, state: "rate_limited", error: "Too many requests from this address. Try again in a minute." };
const WAIT_SECONDS = 42;
const RATE_LIMITED_WITH_WAIT: Failed = { ...RATE_LIMITED, retry_after_seconds: WAIT_SECONDS };
const SIGNED_OUT: Failed = { status: 401, state: "signed_out", error: "Sign in to use live answers." };
const NOT_ALLOWED: Failed = { status: 403, state: "not_allowed", error: "This account isn't on the list for live answers." };
const LIMIT_REACHED: Failed = {
  status: 429,
  state: "limit_reached",
  error: "You've asked 25 questions today, the daily limit. It resets at midnight UTC.",
};

/** The list with its own questions, as each page loads them. */
const DemoList = (props: Omit<ComponentProps<typeof List>, "list">) => <List {...props} list={useDemoQuestions()} />;

type Args = {
  replies: Reply[];
  /** What the eval run's own request gets, instead of the recorded run. */
  evalRun?: Failed | { data: Partial<EvalRun> };
  onLoad: () => void;
  onPick: (question: DemoQuestion) => void;
};

/** A hand-made client: the fixtures' own, except for how it lists the questions and reads their eval run. */
function scriptedClient({ replies, evalRun, onLoad }: Args): KbClient {
  const recorded = fixtureClient(HALDEN);
  const left = [...replies];
  return {
    ...recorded,
    demoQuestions: () => {
      onLoad();
      const reply = left.shift();
      if (!reply) return recorded.demoQuestions();
      if (reply === "the questions, late") {
        return new Promise((resolve) => setTimeout(() => resolve(recorded.demoQuestions()), LATE_MS));
      }
      if (reply === "connection lost") return Promise.reject(new TypeError("Failed to fetch"));
      if (reply === "nothing yet") return new Promise(() => {});
      if (reply === "no questions") return Promise.resolve({ ok: true, data: [] });
      // What the API client makes of a Wi-Fi sign-in page that says OK.
      if (reply === "not a list") return Promise.resolve({ ok: true, data: { state: "bad_request" } as unknown as DemoQuestion[] });
      return Promise.resolve({ ok: false, ...reply });
    },
    evalRun: async (id) => {
      if (!evalRun) return recorded.evalRun(id);
      return "data" in evalRun ? { ok: true, data: evalRun.data as EvalRun } : { ok: false, ...evalRun };
    },
  };
}

function WithClient(args: Args) {
  const [client] = useState(() => scriptedClient(args));
  return (
    <KbClientProvider client={client}>
      <DemoList company={fixtures(HALDEN).tenant} companies={COMPANIES} onPick={args.onPick} />
    </KbClientProvider>
  );
}

const meta: Meta<Args> = {
  title: "Ask/Demo list error",
  parameters: { layout: "fullscreen" },
  args: { replies: [], onLoad: fn(), onPick: fn() },
  argTypes: { replies: { control: false }, evalRun: { control: false } },
  decorators: [
    (Story) => (
      <div style={{ background: "var(--canon-color-page)", padding: "var(--canon-space-page-padding)" }}>
        <Story />
      </div>
    ),
  ],
  render: (args) => <WithClient {...args} />,
};
export default meta;
type Story = StoryObj<Args>;

const loadAgain = (canvasElement: HTMLElement) =>
  within(canvasElement).findByRole("button", { name: /^Load(ing)? questions again$/ });

export const ServerError: Story = { args: { replies: [SERVER_ERROR] } };

export const ConnectionLost: Story = { args: { replies: ["connection lost"] } };

/** A reply that isn't Canon's, such as a Wi-Fi sign-in page. */
export const UnexpectedReply: Story = { args: { replies: ["not a list"] } };

export const EvalRunUnreadable: Story = { args: { evalRun: SERVER_ERROR } };

/** The eval run loads, and holds no result for the recorded questions. */
export const EvalRunDoesntMatch: Story = {
  args: { evalRun: { data: { started: fixtures(HALDEN).answers[0]!.recorded_at, results: [] } } },
};

/** What the API says when the demo has ended: none of it is passed on. */
export const SignedOut: Story = { args: { replies: [SIGNED_OUT] } };
export const NotOnTheList: Story = { args: { replies: [NOT_ALLOWED] } };
export const LimitReached: Story = { args: { replies: [LIMIT_REACHED] } };

export const ReloadFocus: Story = {
  args: { replies: [SIGNED_OUT] },
  play: async ({ canvasElement }) => {
    const button = await within(canvasElement).findByRole("button", { name: "Reload page" });
    await userEvent.tab();
    await expect(button).toHaveFocus();
  },
};

export const TooManyRequests: Story = { args: { replies: [RATE_LIMITED_WITH_WAIT] }, beforeEach: stopClock };

export const TooManyRequestsWaitOver: Story = {
  args: { replies: [RATE_LIMITED_WITH_WAIT] },
  beforeEach: stopClock,
  play: async ({ canvasElement }) => {
    const button = await loadAgain(canvasElement);
    await expect(button).toHaveAttribute("aria-disabled", "true");
    setClock(CLOCK_STOPPED_AT + WAIT_SECONDS * 1000);
    await waitFor(() => expect(button).toHaveAttribute("aria-disabled", "false"));
  },
};

/** The countdown running, with no wait given, so it lasts 60 seconds. */
export const TooManyRequestsCountingDown: Story = { args: { replies: [RATE_LIMITED] } };

/** The pointer is put over the button by whoever takes the screenshot. */
export const Hover: Story = { args: { replies: [SERVER_ERROR] } };

export const Focus: Story = {
  args: { replies: [SERVER_ERROR] },
  play: async ({ canvasElement }) => {
    const button = await loadAgain(canvasElement);
    await userEvent.tab();
    await expect(button).toHaveFocus();
  },
};

/** "Load questions again" is disabled until a reply comes, and keeps the focus. Pressing it three times at once loads once. */
export const LoadingAgain: Story = {
  args: { replies: [SERVER_ERROR, "nothing yet"] },
  play: async ({ canvasElement, args }) => {
    const button = await loadAgain(canvasElement);
    button.focus();
    for (let press = 0; press < 3; press++) button.click();
    await waitFor(() => expect(button).toHaveAttribute("aria-disabled", "true"));
    button.click();
    // Long enough for another load to have started, if it were going to.
    await new Promise((resolve) => setTimeout(resolve, 100));
    await expect(args.onLoad).toHaveBeenCalledTimes(2);
    await expect(button).toHaveFocus();
  },
};

/** Loaded again, and the questions are there. The tests press the button. */
export const LoadedAgain: Story = { args: { replies: [SERVER_ERROR] } };

/** Loaded again, a second after the button is pressed. The tests press it, then click elsewhere. */
export const LoadedAgainLate: Story = { args: { replies: [SERVER_ERROR, "the questions, late"] } };

/** Loaded again, and there are none. The tests press the button. */
export const LoadedAgainAndEmpty: Story = { args: { replies: [SERVER_ERROR, "no questions"] } };

/** Loaded again, and the demo has ended. The tests press the button. */
export const LoadedAgainAndEnded: Story = { args: { replies: [SERVER_ERROR, SIGNED_OUT] } };

/** Loaded again, and the same failure twice, then another. The tests press the button. */
export const LoadedAgainAndFailedAgain: Story = { args: { replies: [SERVER_ERROR, SERVER_ERROR, "connection lost"] } };
