/**
 * A request that doesn't work, one story per state in
 * docs/specs/s4b-1a-card-and-failures.md. Each story asks one question as soon as
 * it opens, through the KbClient provider, and `replies` is what comes back, in
 * order. Every reply after those is the recorded answer.
 *
 * The question has two recorded answers, on two dates, and these stories ask for
 * the past one. Asking again without the date would show the other.
 */
import { Button } from "@carbon/react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useEffect, useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { AskOutcome } from "../../components/ask/AskOutcome.tsx";
import { useAsk } from "../../components/ask/useAsk.ts";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import type { KbClient, Result } from "../../lib/kb/client.ts";
import { fixtureClient } from "../../lib/kb/fixtures/index.ts";
import type { Answer, ApiError, AskInput } from "../../lib/kb/types.ts";
import { recordedOn } from "../recordedOn.ts";

const TENANT = "halden-goods";
const TODAY = recordedOn(TENANT);
const ASKED: AskInput = { question: "How many days do I have to return something?", as_of: "2026-01-10" };
const ASKED_NEXT: AskInput = { question: "Is shipping free?", as_of: TODAY };

type Failed = { status: number } & ApiError;
type Reply = Failed | "connection lost" | "nothing yet" | Promise<Result<Answer>>;

const SERVER_ERROR: Failed = { status: 502, state: "server_error", error: "Canon couldn't answer this question." };
const RATE_LIMITED: Failed = { status: 429, state: "rate_limited", error: "Too many requests from this address. Try again in a minute." };
const WAIT_SECONDS = 42;
const RATE_LIMITED_WITH_WAIT: Failed = { ...RATE_LIMITED, retry_after_seconds: WAIT_SECONDS };
const UNKNOWN: Failed = { status: 404, state: "unknown_tenant", error: "No such knowledge base." };
/** What the API client makes of a reply that isn't JSON. */
const NOT_CANONS: Failed = { status: 404, state: "bad_request", error: "Unexpected response (404)" };

type Args = { replies: Reply[]; onRequest: (input: AskInput) => void };

/** A hand-made client: the fixtures' own, except for how it replies to a question. */
function scriptedClient({ replies, onRequest }: Args): KbClient {
  const recorded = fixtureClient(TENANT);
  const left = [...replies];
  return {
    ...recorded,
    ask: (input) => {
      onRequest(input);
      const reply = left.shift();
      if (!reply) return recorded.ask(input);
      if (reply === "connection lost") return Promise.reject(new TypeError("Failed to fetch"));
      if (reply === "nothing yet") return new Promise(() => {});
      return reply instanceof Promise ? reply : Promise.resolve({ ok: false, ...reply });
    },
  };
}

function Asked() {
  const { asked, ask, askAgain } = useAsk();
  useEffect(() => {
    ask(ASKED);
  }, []);
  return <AskOutcome asked={asked} askAgain={askAgain} today={TODAY} />;
}

function WithClient(args: Args) {
  const [client] = useState(() => scriptedClient(args));
  return (
    <KbClientProvider client={client}>
      <Asked />
    </KbClientProvider>
  );
}

const meta: Meta<Args> = {
  title: "Ask/Failed request",
  parameters: { layout: "fullscreen" },
  args: { onRequest: fn() },
  argTypes: { replies: { control: false } },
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

const askAgain = (canvasElement: HTMLElement) => within(canvasElement).findByRole("button", { name: /^Ask(ing)? again$/ });

/**
 * Stops the clock for one story, so its countdown always reads the same. Not
 * Storybook's spyOn, which reads the clock itself each time it is called.
 */
const CLOCK_STOPPED_AT = Date.parse("2026-11-22T12:00:00Z");
const setClock = (at: number) => {
  Date.now = () => at;
};
function stopClock() {
  const realNow = Date.now;
  setClock(CLOCK_STOPPED_AT);
  return () => {
    Date.now = realNow;
  };
}

export const ServerError: Story = { args: { replies: [SERVER_ERROR] } };

export const NetworkError: Story = { args: { replies: ["connection lost"] } };

export const TooManyRequests: Story = { args: { replies: [RATE_LIMITED_WITH_WAIT] }, beforeEach: stopClock };

export const TooManyRequestsWaitOver: Story = {
  args: { replies: [RATE_LIMITED_WITH_WAIT] },
  beforeEach: stopClock,
  play: async ({ canvasElement }) => {
    const button = await askAgain(canvasElement);
    await expect(button).toHaveAttribute("aria-disabled", "true");
    setClock(CLOCK_STOPPED_AT + WAIT_SECONDS * 1000);
    await waitFor(() => expect(button).toHaveAttribute("aria-disabled", "false"));
  },
};

export const UnknownError: Story = { args: { replies: [UNKNOWN] } };

/** Not a state of its own in the SPEC: an unknown error that isn't in Canon's own format. */
export const UnknownErrorNotCanons: Story = { name: "Unknown Error, Not Canon's", args: { replies: [NOT_CANONS] } };

/** The pointer is put over "Ask again" by whoever takes the screenshot. */
export const Hover: Story = { args: { replies: [SERVER_ERROR] } };

export const Focus: Story = {
  args: { replies: [SERVER_ERROR] },
  play: async ({ canvasElement }) => {
    const button = await askAgain(canvasElement);
    await userEvent.tab();
    await expect(button).toHaveFocus();
  },
};

/** "Ask again" is disabled until a reply comes, and keeps the focus. Pressing it three times at once sends one request. */
export const Disabled: Story = {
  args: { replies: [SERVER_ERROR, "nothing yet"] },
  play: async ({ canvasElement, args }) => {
    const button = await askAgain(canvasElement);
    button.focus();
    for (let press = 0; press < 3; press++) button.click();
    await waitFor(() => expect(button).toHaveAttribute("aria-disabled", "true"));
    button.click();
    await expect(args.onRequest).toHaveBeenCalledTimes(2);
    await expect(button).toHaveFocus();
  },
};

/** Not a state of its own in the SPEC: the countdown running, with no wait given, so it lasts 60 seconds. */
export const TooManyRequestsCountingDown: Story = { args: { replies: [RATE_LIMITED] } };

/** Not a state of its own in the SPEC: asked again and answered. Both requests are the same. */
export const AskedAgainAndAnswered: Story = {
  args: { replies: [SERVER_ERROR] },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(await askAgain(canvasElement));
    // The failure has the same date line, so the answer is looked for by its name.
    const answer = within(await within(canvasElement).findByRole("group", { name: /^Answer to: / }));
    await expect(answer.getByText("As of January 10, 2026")).toBeVisible();
    await expect(args.onRequest).toHaveBeenCalledTimes(2);
    await expect(args.onRequest).toHaveBeenNthCalledWith(1, ASKED);
    await expect(args.onRequest).toHaveBeenNthCalledWith(2, ASKED);
  },
};

/** Not a state of its own in the SPEC: asked again three times, and a different failure each time. */
export const AskedAgainAndFailedAgain: Story = {
  args: { replies: [SERVER_ERROR, SERVER_ERROR, "connection lost", UNKNOWN] },
};

let releaseFirstReply = () => {};

function AskedTwice() {
  const { asked, ask, askAgain } = useAsk();
  return (
    <>
      <Button kind="tertiary" onClick={() => ask(ASKED)}>First question</Button>
      <Button kind="tertiary" onClick={() => ask(ASKED_NEXT)}>Second question</Button>
      <AskOutcome asked={asked} askAgain={askAgain} today={TODAY} />
    </>
  );
}

function WithSlowFirstReply({ onRequest }: Args) {
  const [client] = useState(() => {
    const first = new Promise<Result<Answer>>((resolve) => {
      releaseFirstReply = () => resolve({ ok: false, ...SERVER_ERROR });
    });
    return scriptedClient({ replies: [first], onRequest });
  });
  return (
    <KbClientProvider client={client}>
      <AskedTwice />
    </KbClientProvider>
  );
}

/** Not a state of its own in the SPEC: two questions asked before the first reply arrives, and the first reply arriving last (F32). */
export const AnOlderReplyLast: Story = {
  args: { replies: [] },
  render: (args) => <WithSlowFirstReply {...args} />,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "First question" }));
    await userEvent.click(canvas.getByRole("button", { name: "Second question" }));
    await expect(args.onRequest).toHaveBeenCalledTimes(2);
    await expect(await canvas.findByRole("heading", { name: ASKED_NEXT.question })).toBeVisible();
    releaseFirstReply();
    // Long enough for the older reply to have been shown, if it were going to be.
    await new Promise((resolve) => setTimeout(resolve, 200));
    await expect(canvas.getByRole("heading")).toHaveTextContent(ASKED_NEXT.question);
    await expect(canvas.queryByRole("alert")).toBeNull();
  },
};
