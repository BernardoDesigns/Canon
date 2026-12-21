/**
 * The clause page inside the real app shell (docs/specs/s1b-clause-page.md), in mock mode. `replies` is what
 * loading the clause gets, in order, before the recorded clause. `journey` starts on the read-only demo's Ask page
 * instead, where the shell's "Ask" link and the page's own links stand in for the router: a quote opens its clause,
 * "Back to your answer" comes back to the Ask page, which keeps its answer above the page, as the layout does.
 */
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState, type MouseEvent } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { ClausePage } from "../../components/clause/ClausePage.tsx";
import { DemoAsk } from "../../components/ask/DemoAsk.tsx";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { sectionHref } from "../../components/shell/sections.ts";
import type { KbClient } from "../../lib/kb/client.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { ApiError, ClauseView } from "../../lib/kb/types.ts";
import { stopClock } from "../ask/stopClock.ts";

const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);
const HALDEN = "halden-goods";
const TODAY = "2026-11-22";
const LATE_MS = 1000;
const RETURNS = "How many days do I have to return something?";

type ApiFailure = { status: number } & ApiError;
type Reply = ApiFailure | "nothing yet" | "late";
const SERVER_ERROR: ApiFailure = { status: 502, state: "server_error", error: "Canon couldn't answer this question." };
const RATE_LIMITED: ApiFailure = { status: 429, state: "rate_limited", error: "Too many requests.", retry_after_seconds: 42 };
const SIGNED_OUT: ApiFailure = { status: 401, state: "signed_out", error: "Sign in to use live answers." };
const NOT_ALLOWED: ApiFailure = { status: 403, state: "not_allowed", error: "This account isn't on the list for live answers." };

type Args = {
  tenant: string;
  /** The clause's name, such as `returns-window@v2`. */
  name: string;
  replies: Reply[];
  /** Changes the clause the fixtures send, to make one the data doesn't hold. */
  edit?: (view: ClauseView) => ClauseView;
  /** Starts on the Ask page, with nothing asked. */
  journey: boolean;
  /** The room the page has, when it is less than the screen's. */
  width?: string;
};

/** The fixtures' own client, except for how it answers a clause. */
function scriptedClient({ tenant, replies, edit }: Args): KbClient {
  const recorded = fixtureClient(tenant);
  const left = [...replies];
  return {
    ...recorded,
    clause: async (name) => {
      const reply = left.shift();
      if (reply === "nothing yet") return new Promise(() => {});
      if (reply && reply !== "late") return { ok: false, ...reply };
      if (reply === "late") await new Promise((resolve) => setTimeout(resolve, LATE_MS));
      const result = await recorded.clause(name);
      return edit && result.ok ? { ok: true, data: edit(result.data) } : result;
    },
  };
}

function ClausePageStory(args: Args) {
  const [client] = useState(() => scriptedClient(args));
  const [at, setAt] = useState<string | null>(args.journey ? null : args.name);
  const company = fixtures(args.tenant).tenant;
  const follow = (e: MouseEvent<HTMLElement>) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>("a[href*='/clauses/'], a[href$='/ask']");
    if (!link) return;
    e.preventDefault();
    const clause = link.pathname.includes("/clauses/");
    // After the press has finished, as a navigation is: the link's own handler keeps its place first. The router
    // starts a new page at its top, and the page it goes back to is not scrolled by it.
    setTimeout(() => {
      if (clause) window.scrollTo(0, 0);
      setAt(clause ? decodeURIComponent(link.pathname.split("/clauses/")[1]!) : null);
    });
  };
  return (
    <KbClientProvider client={client}>
      <AskKeepProvider company={args.tenant}>
        <div style={{ display: "contents" }} onClickCapture={follow}>
          <AppShell tenants={COMPANIES} tenant={args.tenant}>
            <div style={{ maxInlineSize: args.width }}>
              {at ? <ClausePage key={at} company={company} name={at} /> : <DemoAsk company={company} companies={COMPANIES} today={TODAY} />}
            </div>
          </AppShell>
        </div>
      </AskKeepProvider>
    </KbClientProvider>
  );
}

const meta: Meta<Args> = {
  title: "Clause/Clause page",
  parameters: { layout: "fullscreen" },
  args: { tenant: HALDEN, name: "returns-window@v2", replies: [], journey: false },
  argTypes: { replies: { control: false }, edit: { control: false } },
  render: (args) => <ClausePageStory {...args} />,
};
export default meta;
type Story = StoryObj<Args>;

const at = (name: string, story: Story = {}): Story => ({
  ...story,
  args: { name, ...story.args },
  parameters: { kb: { tenant: story.args?.tenant ?? HALDEN }, nextjs: { appDirectory: true, navigation: { pathname: sectionHref(story.args?.tenant ?? HALDEN, "ask") } } },
});

export const Default = at("return-shipping-fee@v1");
/** The clause in force that has an older version: its quote with the earlier one under it, the differences marked. */
export const OlderVersionToCompare = at("returns-window@v2");
/** The version that was replaced: the newer one is under its quote. */
export const ReplacedRule = at("returns-window@v1");
export const SourcesDisagree = at("refund-timing-terms@v1");
/** The conflict's title names values that neither quote holds, so nothing is marked and both wordings still show. */
export const NothingMarked = at("refund-timing-terms@v1", { args: { edit: (view) => ({ ...view, conflict: "Refund timing: 3 weeks vs 2 weeks" }) } });
/** One version and no conflict: "No change since", and the Source and Versions sections stay. */
export const NothingToCompare = at("cookies@v1");
export const MissingOptionalFields = at("cookies@v1", { args: { edit: (view) => ({ ...view, policy: null }) } });
export const RuleInTwoDocuments = at("damaged-or-wrong-items@v1");
export const NeedsReviewUnverified = at("work-from-abroad@v1", { args: { tenant: "brightwater-labs" } });
export const ShortestContent = at("refund-timing-shipping@v1");
export const LongestString = at("refund-timing-terms@v1");
export const LeastRoom = at("refund-timing-terms@v1", { args: { width: "16rem" } });
export const OpenedFromSharedLink = at("returns-window@v2");

export const Loading = at("returns-window@v2", { args: { replies: ["nothing yet"] } });
export const CantLoad = at("returns-window@v2", { args: { replies: [SERVER_ERROR] } });
export const TooManyRequests = at("returns-window@v2", { args: { replies: [RATE_LIMITED] }, beforeEach: stopClock });
export const SignedOut = at("returns-window@v2", { args: { replies: [SIGNED_OUT] } });
export const NotOnTheList = at("returns-window@v2", { args: { replies: [NOT_ALLOWED] } });
export const NoSuchClause = at("no-such-clause@v9");

/** "Try again" is pressed, the clause comes a second later and then has the focus, on its title. */
export const TryAgain = at("returns-window@v2", {
  args: { replies: [SERVER_ERROR, "late"] },
  play: async ({ canvasElement }) => {
    await userEvent.click(await within(canvasElement).findByRole("button", { name: "Try again" }));
    const title = await within(canvasElement).findByRole("heading", { level: 1, name: "Return window" }, { timeout: 3000 });
    await waitFor(() => expect(title).toHaveFocus());
  },
});

/** Picks the demo's returns question, so that its answer is on the Ask page to open a quote from. */
const answered = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const canvas = within(canvasElement);
  await userEvent.click((await canvas.findAllByRole("button", { name: new RegExp(`^${RETURNS}`) }))[0]!);
  await canvas.findByRole("link", { name: /^Return window, version/ });
};

export const AnswerOnTheAskPage = at("returns-window@v2", { args: { journey: true }, play: answered });

/** A quote opened from the answer: the page has the way back to it. */
export const OpenedFromAnAnswer = at("returns-window@v2", {
  args: { journey: true },
  play: async (context) => {
    await answered(context);
    const canvas = within(context.canvasElement);
    await userEvent.click(await canvas.findByRole("link", { name: /^Return window, version/ }));
    await canvas.findByRole("link", { name: "Back to your answer" });
  },
});
