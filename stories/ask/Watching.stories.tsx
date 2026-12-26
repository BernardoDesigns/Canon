/**
 * Watching Canon work on the live Ask page, inside the real app shell (docs/specs/slower-steps.md). The rules are the ones each
 * recorded answer was written from. `script` is what the server says and when: a step's name, a wait in milliseconds, or how it ends.
 * What comes back after the script is the recorded answer.
 */
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { type MouseEvent, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { LiveAsk } from "../../components/ask/LiveAsk.tsx";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { sectionHref } from "../../components/shell/sections.ts";
import type { KbClient } from "../../lib/kb/client.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { AskInput, Step, TitledAnswer } from "../../lib/kb/types.ts";
import { recordedOn } from "../recordedOn.ts";

const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);
const HALDEN = "halden-goods";
const TODAY = recordedOn(HALDEN);
const SOFA = "When will my sofa ship?";
const GIFT_CARD = "Can I return a gift card?";
const LAMP = "My lamp showed up 10 days ago and I don't like it. Can I still send it back?";
/** As long as a question can be. */
const LONGEST = `${"My sofa was meant to come last week and nobody has told me where it is. ".repeat(14)}`.slice(0, 976) + " When will my sofa ship?";
const REFUND = "How long does it take to get my refund after you receive my return?";

type Said = "search" | "pick" | "pick one" | "pick none" | "pick long" | "write" | "again" | "again other" | "check" | "wait" | "fail" | "limit" | "lost" | "release" | number;
type Args = { tenant: string; question: string; script: Said[]; stillWorkingAfterMs: number };

/** The rules an answer was written from, as the server sends them. */
function rulesOf(tenant: string, answer: TitledAnswer) {
  const { pages } = fixtures(tenant).index;
  return answer.context_ids.map((id) => {
    const page = pages.find((p) => p.id === id)!;
    return { id, title: page.title, quote: page.quote! };
  });
}

function scriptedClient({ tenant, script }: Args): KbClient {
  const recorded = fixtureClient(tenant);
  let asked = 0;
  return {
    ...recorded,
    async ask(input: AskInput, onStep?: (step: Step) => void) {
      const reply = await recorded.ask({ ...input, question: input.question === LONGEST ? SOFA : input.question, as_of: TODAY });
      if (!reply.ok || asked++) return reply;
      const rules = rulesOf(tenant, reply.data);
      const long = rules.map((rule) => ({ ...rule, quote: `${rule.quote} `.repeat(4).trim() }));
      const steps: Partial<Record<string, Step>> = {
        search: { step: "search", rules: 39 },
        pick: { step: "pick", rules },
        "pick one": { step: "pick", rules: rules.filter(({ id }) => reply.data.citations.some((c) => c.clause_id === id)).slice(0, 1) },
        "pick none": { step: "pick", rules: [] },
        "pick long": { step: "pick", rules: long },
        write: { step: "write" },
        again: { step: "write", failed: "quote" },
        "again other": { step: "write", failed: "other" },
        check: { step: "check" },
      };
      for (const said of script) {
        if (typeof said === "number") await new Promise((r) => setTimeout(r, said));
        else if (said === "wait") await new Promise(() => {});
        else if (said === "release") await new Promise<void>((r) => void ((window as unknown as { releaseReply: () => void }).releaseReply = r));
        else if (said === "lost") throw new TypeError("network error");
        else if (said === "fail") return { ok: false, status: 502, state: "server_error", error: "Canon couldn't answer this question." };
        else if (said === "limit") return { ok: false, status: 429, state: "limit_reached", error: "You've asked 25 questions today, the daily limit. It resets at midnight UTC.", retry_after_seconds: 3600 };
        else onStep?.(steps[said]!);
      }
      return reply;
    },
  };
}

function Page(args: Args) {
  const [client] = useState(() => scriptedClient(args));
  // The menu's "Wiki" and "Ask" links leave the page and come back to it. The question stays out meanwhile.
  const [away, setAway] = useState(false);
  const follow = (e: MouseEvent) => {
    const path = (e.target as Element).closest("a")?.pathname;
    if (!path || !/\/(wiki|ask)$/.test(path)) return;
    e.preventDefault();
    e.stopPropagation();
    setAway(path.endsWith("/wiki"));
  };
  return (
    <KbClientProvider client={client}>
      <AskKeepProvider company={args.tenant}>
        <div onClickCapture={follow}>
          <AppShell tenants={COMPANIES} tenant={args.tenant}>
            {away ? <h1>Another page</h1> : <LiveAsk company={fixtures(args.tenant).tenant} today={TODAY} signedIn stillWorkingAfterMs={args.stillWorkingAfterMs} />}
          </AppShell>
        </div>
      </AskKeepProvider>
    </KbClientProvider>
  );
}

const meta: Meta<Args> = {
  title: "Ask/Watching",
  parameters: { layout: "fullscreen", kb: { tenant: HALDEN }, nextjs: { appDirectory: true, navigation: { pathname: sectionHref(HALDEN, "ask") } } },
  args: { tenant: HALDEN, question: SOFA, script: ["search", "pick", "write", 2500, "check"], stillWorkingAfterMs: 10_000 },
  render: (args) => <Page {...args} />,
};
export default meta;
type Story = StoryObj<Args>;
type Context = { canvasElement: HTMLElement; args: Args };

const ask = async ({ canvasElement, args }: Context) => {
  const c = within(canvasElement);
  await userEvent.type(await c.findByRole("textbox", { name: "Your question" }), args.question);
  await userEvent.click(await c.findByRole("button", { name: "Ask" }));
};
const sees = (text: string | RegExp) => async (context: Context) => {
  await ask(context);
  await waitFor(() => expect(within(context.canvasElement).getAllByText(text)[0]).toBeVisible(), { timeout: 9000 });
};
const showing = (script: Said[], text: string | RegExp, rest: Partial<Args> = {}): Story => ({ args: { script, ...rest }, play: sees(text) });

/** Ask it yourself: the whole run, a step at a time. */
export const Play: Story = { args: { script: [400, "search", "pick", "write", 4000, "check"] } };
export const NoStepsYet = showing(["wait"], "Asking…");
export const Searching = showing(["search", "wait"], "Searching 39 rules");
export const Picking = showing(["search", "pick", "wait"], "Picking the rules that could answer it");
export const Writing = showing(["search", "pick", "write", "wait"], /^Reading \d+ rules and writing an answer$/);
export const OneRule = showing(["search", "pick one", "write", "wait"], "Reading 1 rule and writing an answer");
export const LongRules = showing(["search", "pick long", "write", "wait"], /^Reading/, { question: LAMP });
export const LongestQuestion: Story = {
  args: { script: ["search", "pick", "write", "wait"], question: LONGEST },
  play: async ({ canvasElement, args }) => {
    const c = within(canvasElement);
    await userEvent.click(await c.findByRole("textbox", { name: "Your question" }));
    await userEvent.paste(args.question);
    await userEvent.click(await c.findByRole("button", { name: "Ask" }));
    await waitFor(() => expect(c.getByText(/^Reading/)).toBeVisible(), { timeout: 9000 });
  },
};
export const WritingAgain = showing(["search", "pick", "write", "check", "again", "wait"], "A quote didn't match. Writing it again.");
export const WritingAgainOther = showing(["search", "pick", "write", "check", "again other", "wait"], "The answer didn't pass its check. Writing it again.");
export const Checking = showing(["search", "pick", "write", "check", "wait"], "Checking the quotes, word for word");
export const NoRuleMatched = showing(["search", "pick none", "wait"], "No rule matched");
export const StillWorking = showing(["search", "pick", "write", "wait"], /^Still working/, { stillWorkingAfterMs: 1500 });
/** Late already when the first answer fails its check, which is news. */
export const WritingAgainLate = showing(["search", "pick", "write", 300, "check", "again", "wait"], "A quote didn't match. Writing it again.", { stillWorkingAfterMs: 1 });
/** The ten seconds run out while that news is on the page. */
export const LateOnNews: Story = { args: { script: ["search", "pick", "write", "check", "again", "wait"], stillWorkingAfterMs: 7500 } };
/** Every step at once, as from a server that needs no time: they share 4.8 seconds. */
export const AllAtOnce: Story = { args: { script: ["search", "pick", "write", "check"] } };
/** The day's money is gone, so Canon stops before it reads a rule. */
export const NotRead = showing(["search", "pick"], /none quoted$/, { question: GIFT_CARD });
export const Answered = showing(["search", "pick", "write", "check"], /quoted$/);
export const AnsweredWithFour = showing(["search", "pick", "write", "check"], /quoted$/, { question: LAMP });
export const AnsweredSourcesDisagree = showing(["search", "pick", "write", "check"], /quoted$/, { question: REFUND });
export const HandedOff = showing(["search", "pick", "write", "check"], /none quoted$/, { question: GIFT_CARD });
/** Waits at the end until a test lets the answer go. */
export const Held: Story = { args: { script: ["search", "pick", "write", "check", "release"] } };
/** The same, and then it fails. */
export const HeldFailure: Story = { args: { script: ["search", "pick", "write", "release", "fail"] } };
export const FailedHalfway = showing(["search", "pick", "write", 200, "fail"], "Something went wrong on Canon's side. This attempt didn't use up a question.");
export const LostHalfway = showing(["search", "pick", "write", 200, "lost"], /^The connection to Canon was lost/);
export const LimitHalfway = showing(["search", "limit"], /^You've asked today's/);
