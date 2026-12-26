/**
 * The Ask page of the public demo with live questions on, inside the real app shell (docs/specs/live-demo.md). `opens` is
 * what the page hears when it asks whether questions can be asked, and `replies` what each question of one's own gets.
 * After those it is the recorded answer, as a recorded question picked from the list always gets.
 */
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import { DemoLive } from "../../components/ask/DemoLive.tsx";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { sectionHref } from "../../components/shell/sections.ts";
import type { KbClient } from "../../lib/kb/client.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { ApiError, AskInput } from "../../lib/kb/types.ts";
import { recordedOn } from "../recordedOn.ts";

const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);
const HALDEN = "halden-goods";
const TODAY = recordedOn(HALDEN);

type Refusal = { status: number } & ApiError;
const USED_UP: Refusal = { status: 429, state: "limit_reached", error: "You've asked 10 questions today, the daily limit. It resets at midnight UTC.", retry_after_seconds: 3600 };
const NO_MONEY: Refusal = { status: 429, state: "budget_spent", error: "The demo has used today's budget for live answers. It resets at midnight UTC.", retry_after_seconds: 3600 };
const NOT_WORKING: Refusal = { status: 503, state: "live_unavailable", error: "Live answers aren't working right now." };
const ONE_OFF: Refusal = { status: 502, state: "server_error", error: "Canon couldn't answer this question." };
const TOO_FAST: Refusal = { status: 429, state: "rate_limited", error: "Too many requests.", retry_after_seconds: 42 };
const SIGNED_OUT: Refusal = { status: 401, state: "signed_out", error: "Sign in to use live answers." };

type Args = { opens?: Refusal; /** What later looks hear, one each and then all is well. Without it they hear `opens`. */ then?: Refusal[]; recordedLost?: boolean; lookAgainMs?: number; replies: Refusal[]; listFails?: Refusal; onAsk: (input: AskInput) => void };

function scriptedClient({ opens, then, recordedLost, replies, listFails, onAsk }: Args): KbClient {
  const recorded = fixtureClient(HALDEN);
  const left = [...replies];
  let looks = 0;
  return {
    ...recorded,
    demoLive: async () => {
      const refusal = looks++ && then ? then[looks - 2] : opens;
      return refusal ? { ok: false, ...refusal } : { ok: true, data: { live: true } };
    },
    demoQuestions: () => (listFails ? Promise.resolve({ ok: false, ...listFails }) : recorded.demoQuestions()),
    async ask(input, onStep) {
      onAsk(input);
      if (input.recorded && recordedLost) throw new TypeError("network error");
      const reply = await recorded.ask({ ...input, as_of: input.as_of ?? TODAY });
      if (input.recorded || !reply.ok) return reply;
      const refusal = left.shift();
      if (refusal) return { ok: false, ...refusal };
      const { pages } = fixtures(HALDEN).index;
      onStep?.({ step: "search", rules: pages.length });
      onStep?.({ step: "pick", rules: reply.data.context_ids.map((id) => pages.find((p) => p.id === id)!).map(({ id, title, quote }) => ({ id, title, quote: quote! })) });
      onStep?.({ step: "write" });
      return reply;
    },
  };
}

function Page(args: Args) {
  const [client] = useState(() => scriptedClient(args));
  return (
    <KbClientProvider client={client}>
      <AskKeepProvider company={HALDEN}>
        <AppShell tenants={COMPANIES} tenant={HALDEN}>
          <DemoLive company={fixtures(HALDEN).tenant} companies={COMPANIES} today={TODAY} lookAgainMs={args.lookAgainMs ?? (args.then ? 1500 : undefined)} />
        </AppShell>
      </AskKeepProvider>
    </KbClientProvider>
  );
}

const meta: Meta<Args> = {
  title: "Ask/Demo live",
  parameters: { layout: "fullscreen", kb: { tenant: HALDEN }, nextjs: { appDirectory: true, navigation: { pathname: sectionHref(HALDEN, "ask") } } },
  args: { replies: [], onAsk: fn() },
  render: (args) => <Page {...args} />,
};
export default meta;
type Story = StoryObj<Args>;

const asks: Story["play"] = async ({ canvasElement }) => {
  const c = within(canvasElement);
  await userEvent.type(await c.findByRole("textbox", { name: "Your question" }), "When will my sofa ship?");
  await userEvent.click(await c.findByRole("button", { name: "Ask" }));
};
const sees = (text: string): Story["play"] => async ({ canvasElement }) => {
  await expect(await within(canvasElement).findByText(text)).toBeVisible();
};

export const Default: Story = { play: sees("Or try one of these") };
export const Answered: Story = { play: asks };
export const UsedUp: Story = { args: { opens: USED_UP }, play: sees("You've asked today's 10 questions.") };
export const NoMoney: Story = { args: { opens: NO_MONEY }, play: sees("The demo has used today's budget for live answers.") };
export const NotWorking: Story = { args: { opens: NOT_WORKING }, play: sees("Live answers aren't working right now.") };
/** The store was slow once. The next look finds all is well. */
export const WorksAgain: Story = { args: { opens: NOT_WORKING, then: [] }, play: sees("Live answers aren't working right now.") };
/** The same, and only coming back to the tab makes it look. */
export const WorksAgainOnReturn: Story = { args: { opens: NOT_WORKING, then: [], lookAgainMs: 600_000 }, play: sees("Live answers aren't working right now.") };
/** Then the day's money goes too. */
export const NoMoneyLater: Story = { args: { replies: [NOT_WORKING], then: [NO_MONEY, NO_MONEY, NO_MONEY, NO_MONEY, NO_MONEY, NO_MONEY] }, play: asks };
export const RecordedLost: Story = { args: { opens: USED_UP, recordedLost: true }, play: sees("You've asked today's 10 questions.") };
export const UsedUpWhenAsked: Story = { args: { replies: [USED_UP] }, play: asks };
export const NotWorkingWhenAsked: Story = { args: { replies: [NOT_WORKING] }, play: asks };
export const OneOffError: Story = { args: { replies: [ONE_OFF] }, play: asks };
export const TooFast: Story = { args: { replies: [TOO_FAST] }, play: asks };
export const SignedOut: Story = { args: { replies: [SIGNED_OUT] }, play: asks };
export const QuestionsNotLoaded: Story = { args: { opens: NO_MONEY, listFails: ONE_OFF } };
