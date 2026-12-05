/**
 * The Ask page outside demo mode, inside the real app shell, in mock mode
 * (docs/specs/s4b-2a-live-asking.md). `replies` is what comes back each time a
 * question is sent, in order. Every question after those gets a recorded answer,
 * picked by its date and not by its question: sent January 10, 2026, it is Halden's
 * January 10 recording (30 days); any other date, or none, is the November 22 one (14
 * days). Whoever walks the page can word the question any way they like, and a wrong
 * date shows the wrong policy.
 */
import { Button } from "@carbon/react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useRef, useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { LiveAsk } from "../../components/ask/LiveAsk.tsx";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { sectionHref } from "../../components/shell/sections.ts";
import type { KbClient } from "../../lib/kb/client.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { Answer, ApiError, AskInput } from "../../lib/kb/types.ts";
import { CLOCK_STOPPED_AT, setClock, stopClock } from "./stopClock.ts";

const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);
const HALDEN = "halden-goods";
const BRIGHTWATER = "brightwater-labs";
const TODAY = "2026-11-22";
/** How long a late answer takes: long enough for a test to move the focus first. */
const LATE_MS = 1000;

const RETURNS ="How many days do I have to return something?";
const REFUND = "How long does it take to get my refund after you receive my return?";
const GIFT_CARD = "Can I return a gift card?";
const SHIPPING = "Is shipping free?";

type ApiFailure = { status: number } & ApiError;
type Reply = ApiFailure | Answer | "nothing yet" | "late" | "connection lost";

const SERVER_ERROR: ApiFailure = { status: 502, state: "server_error", error: "Canon couldn't answer this question." };
const RATE_LIMITED: ApiFailure = { status: 429, state: "rate_limited", error: "Too many requests.", retry_after_seconds: 42 };
const SIGNED_OUT: ApiFailure = { status: 401, state: "signed_out", error: "Sign in to use live answers." };

/** A recorded answer, by its question and the day it answers for. */
function recorded(tenant: string, question: string, asOf = TODAY): Answer {
  return fixtures(tenant).answers.find((e) => e.question === question && e.as_of === asOf)!.answer;
}

/** What the page's pasted question holds: line breaks, a joined family emoji, accents composed and decomposed. */
const PASTED = "Can my team\u{1F468}‍\u{1F469}‍\u{1F467} return café and café stock?\nThanks \u{1F600}\u{1F600}\n";
function pastedOf(length: number): string {
  let text = "";
  while (text.length + PASTED.length <= length) text += PASTED;
  return text + "x".repeat(length - text.length);
}

type Args = {
  tenant: string;
  replies: Reply[];
  today: string;
  /** Pushes the page taller than the screen, so that a story can scroll it. */
  tall: boolean;
  stillWorkingAfterMs: number;
  /** A button that switches company without leaving the story: the shell's own list only navigates. */
  switcher: boolean;
  onAsk: (input: AskInput) => void;
};

/** The fixtures' own client, except for how it answers. */
function scriptedClient(tenant: string, { replies, onAsk }: Args, left: Reply[]): KbClient {
  const recordedClient = fixtureClient(tenant);
  const byDate = ({ as_of }: AskInput): Answer =>
    tenant === HALDEN ? recorded(tenant, RETURNS, as_of === "2026-01-10" ? "2026-01-10" : TODAY) : recorded(tenant, "How many PTO days do I get a year?");
  const answered = (data: Answer) => Promise.resolve({ ok: true as const, data });
  return {
    ...recordedClient,
    ask: (input) => {
      onAsk(input);
      const reply = left.shift();
      if (!reply) return answered(byDate(input));
      if (reply === "connection lost") return Promise.reject(new TypeError("Failed to fetch"));
      if (reply === "nothing yet") return new Promise(() => {});
      if (reply === "late") return new Promise((resolve) => setTimeout(() => resolve(answered(byDate(input))), LATE_MS));
      return "status" in reply ? Promise.resolve({ ok: false, ...reply }) : answered(reply);
    },
  };
}

function LivePage(args: Args) {
  const [tenant, setTenant] = useState(args.tenant);
  const left = useRef([...args.replies]);
  const clients = useRef(new Map<string, KbClient>());
  if (!clients.current.has(tenant)) clients.current.set(tenant, scriptedClient(tenant, args, left.current));
  return (
    <KbClientProvider client={clients.current.get(tenant)!}>
      <AppShell tenants={COMPANIES} tenant={tenant}>
        <div style={args.tall ? { minHeight: "150vh" } : undefined}>
          {/* Keyed by company, as the page is: switching starts it over. */}
          <LiveAsk key={tenant} company={fixtures(tenant).tenant} today={args.today} stillWorkingAfterMs={args.stillWorkingAfterMs} />
        </div>
        {args.switcher && <Button onClick={() => setTenant(BRIGHTWATER)}>Switch company</Button>}
      </AppShell>
    </KbClientProvider>
  );
}

const meta: Meta<Args> = {
  title: "Ask/Live page",
  parameters: { layout: "fullscreen" },
  args: { tenant: HALDEN, replies: [], today: TODAY, tall: false, stillWorkingAfterMs: 10_000, switcher: false, onAsk: fn() },
  argTypes: { replies: { control: false } },
  render: (args) => <LivePage {...args} />,
};
export default meta;
type Story = StoryObj<Args>;

const at = (story: Story = {}): Story => ({
  ...story,
  parameters: { kb: { tenant: HALDEN }, nextjs: { appDirectory: true, navigation: { pathname: sectionHref(HALDEN, "ask") } } },
});

type Context = { canvasElement: HTMLElement; args: Args };
const box = (c: Context) => within(c.canvasElement).findByRole("textbox", { name: "Your question" });
const askButton = (c: Context) => within(c.canvasElement).findByRole("button", { name: "Ask" });

const typed = (question: string) => async (c: Context) => {
  await userEvent.type(await box(c), question);
};
/** Pasted: a question of a thousand characters isn't typed one key at a time. */
const pasted = (question: string) => async (c: Context) => {
  await userEvent.click(await box(c));
  await userEvent.paste(question);
};
const pressAsk = async (c: Context) => userEvent.click(await askButton(c));
const picked = (date: string) => async (c: Context) => {
  const field = await within(c.canvasElement).findByLabelText("Date");
  await userEvent.type(field, date);
  await userEvent.tab();
};
/** Waits for the page to hand the answer over: the result is there and has the focus. */
const arrived = async (c: Context) => {
  const result = await within(c.canvasElement).findByRole("group", { name: /^(Answer to|Result)/ });
  await waitFor(() => expect(result).toHaveFocus());
};
const then = (...steps: ((c: Context) => Promise<unknown>)[]) => async (c: Context) => {
  for (const step of steps) await step(c);
};

export const Idle = at();

export const QuestionTyped = at({ play: typed(RETURNS) });

/** The count appears at 900, and nothing around it moves. */
export const NearTheLengthLimit = at({ play: pasted(pastedOf(950)) });

export const TooLong = at({
  play: then(pasted(pastedOf(1012)), pressAsk, async (c) => expect(await box(c)).toHaveFocus()),
});

export const DatePicked = at({
  play: then(typed(RETURNS), picked("01/10/2026"), async (c) => expect(await within(c.canvasElement).findByLabelText("Date")).toHaveValue("01/10/2026")),
});

export const Pending = at({ args: { replies: ["nothing yet"] }, play: then(typed(RETURNS), pressAsk) });

export const StillWorking = at({
  args: { replies: ["nothing yet"], stillWorkingAfterMs: 100 },
  play: then(typed(RETURNS), pressAsk, async (c) => expect(await within(c.canvasElement).findByText(/^Still working/)).toBeVisible()),
});

export const AnsweredToday = at({ play: then(typed(RETURNS), pressAsk, arrived) });

export const AnsweredPastDate = at({
  play: then(typed(RETURNS), picked("01/10/2026"), pressAsk, arrived, async (c) => {
    await expect(c.args.onAsk).toHaveBeenCalledWith({ question: RETURNS, as_of: "2026-01-10" });
  }),
});

export const LowConfidence = at({ args: { replies: [recorded(HALDEN, REFUND)] }, play: then(typed(REFUND), pressAsk, arrived) });

export const AnsweredQuestionEdited = at({
  play: then(typed(RETURNS), pressAsk, arrived, typed(" Thanks."), async (c) => expect(await askButton(c)).toHaveAttribute("aria-disabled", "false")),
});

export const AnsweredDateChanged = at({
  play: then(typed(RETURNS), pressAsk, arrived, picked("02/01/2026"), async (c) => expect(await askButton(c)).toHaveAttribute("aria-disabled", "false")),
});

export const HandedOff = at({ args: { replies: [recorded(HALDEN, GIFT_CARD)] }, play: then(typed(GIFT_CARD), pressAsk, arrived) });

export const HandoffWithNoReason = at({
  args: { replies: [{ ...recorded(HALDEN, GIFT_CARD), escalate_reason: "" }] },
  play: then(typed(GIFT_CARD), pressAsk, arrived),
});

export const OneCitation = at({ args: { replies: [recorded(HALDEN, SHIPPING)] }, play: then(typed(SHIPPING), pressAsk, arrived) });

/** The most the data has: four. The longest string is the box's own, at the server's cap. */
export const FourCitations = at({ play: then(typed(RETURNS), pressAsk, arrived) });

export const LongestString = at({ play: then(pasted(pastedOf(1000)), pressAsk, arrived) });

export const Failed = at({ args: { replies: [SERVER_ERROR] }, play: then(typed(RETURNS), pressAsk, arrived) });

export const NetworkError = at({ args: { replies: ["connection lost"] }, play: then(typed(RETURNS), pressAsk, arrived) });

export const TooManyRequests = at({ args: { replies: [RATE_LIMITED] }, beforeEach: stopClock, play: then(typed(RETURNS), pressAsk, arrived) });

export const TooManyRequestsWaitOver = at({
  args: { replies: [RATE_LIMITED] },
  beforeEach: stopClock,
  play: then(typed(RETURNS), pressAsk, arrived, async (c) => {
    setClock(CLOCK_STOPPED_AT + (RATE_LIMITED.retry_after_seconds ?? 0) * 1000);
    await waitFor(async () => expect(await askButton(c)).toHaveAttribute("aria-disabled", "false"));
  }),
});

export const SignedOut = at({ args: { replies: [SIGNED_OUT] }, play: then(typed(RETURNS), pressAsk, arrived) });

/** The reader scrolls by hand while the answer is on its way, so it takes neither the focus nor the scroll. */
export const ArrivedAfterScroll = at({
  args: { replies: ["late"], tall: true },
  play: then(typed(RETURNS), pressAsk, async (c) => {
    window.dispatchEvent(new WheelEvent("wheel"));
    window.scrollTo(0, 120);
    await within(c.canvasElement).findByRole("group", { name: /^Answer to/ }, { timeout: 3000 });
  }),
});

/** The answer comes a second after the press. The tests move on, or don't, in between. */
export const AnswerLate = at({ args: { replies: ["late"] }, play: then(typed(RETURNS)) });

/** Typed and sent, then the company is switched while it waits: its answer never shows under the other one. */
export const CompanySwitchedWhilePending = at({
  args: { replies: ["late"], switcher: true },
  play: then(typed(RETURNS), pressAsk, async (c) => {
    await userEvent.click(await within(c.canvasElement).findByRole("button", { name: "Switch company" }));
  }),
});

/** One press sends one request, however it is made. */
export const DoubleClick = at({
  args: { replies: ["late"] },
  play: then(typed(RETURNS), async (c) => {
    await userEvent.dblClick(await askButton(c));
    await arrived(c);
    await expect(c.args.onAsk).toHaveBeenCalledTimes(1);
  }),
});

export const EnterHeldDown = at({
  args: { replies: ["late"] },
  play: then(typed(RETURNS), async (c) => {
    (await askButton(c)).focus();
    await userEvent.keyboard("{Enter>5/}");
    await userEvent.keyboard("{/Enter}");
    await arrived(c);
    await expect(c.args.onAsk).toHaveBeenCalledTimes(1);
  }),
});

/** The pointer is put over Ask by whoever takes the screenshot. */
export const Hover = at({ play: typed(RETURNS) });

export const Focus = at({
  play: then(typed(RETURNS), async (c) => {
    (await askButton(c)).focus();
    await expect(await askButton(c)).toHaveFocus();
  }),
});

/** Nothing typed: Ask can still be reached, and does nothing. */
export const Disabled = at({
  play: async (c) => {
    const ask = await askButton(c);
    ask.focus();
    await expect(ask).toHaveAttribute("aria-disabled", "true");
    await expect(ask).toHaveFocus();
  },
});
