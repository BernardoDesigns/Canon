/**
 * The Wiki page inside the real app shell (docs/specs/s2b-wiki-page.md), in mock mode. A rule's link opens its clause page
 * in place, and that page's "Back to the Wiki" comes back, both standing in for the router, with what is held above the
 * pages kept, as the layout does.
 */
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState, type MouseEvent } from "react";
import { userEvent, within } from "storybook/test";
import { ClausePage } from "../../components/clause/ClausePage.tsx";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { sectionHref } from "../../components/shell/sections.ts";
import { WikiPage } from "../../components/wiki/WikiPage.tsx";
import type { KbClient } from "../../lib/kb/client.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures, type Scenario } from "../../lib/kb/fixtures/index.ts";
import { beforeAnswer } from "../settled.ts";
import { SERVER_ERROR, SIGNED_OUT } from "../clause/scripted.ts";

const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);
const HALDEN = "halden-goods";

type Args = {
  tenant: string;
  scenario: Scenario;
  /** The failure the list gets the first time it is asked for. */
  fails?: typeof SERVER_ERROR;
  /** The room the page has, when it is less than the screen's. */
  width?: string;
  /** As it was before a person settled the refund timing disagreement. */
  unsettled?: boolean;
  /** The read-only demo, where Ask has no box to type a question into. */
  demo?: boolean;
};

function client({ tenant, scenario, fails, unsettled }: Args): KbClient {
  const recorded = fixtureClient(tenant, scenario);
  let failure = fails;
  return {
    ...recorded,
    wiki: async () => {
      if (!failure) {
        const list = await recorded.wiki();
        return unsettled && list.ok ? { ok: true, data: beforeAnswer(list.data) } : list;
      }
      const reply = { ok: false as const, ...failure };
      failure = undefined;
      return reply;
    },
  };
}

function WikiPageStory(args: Args) {
  const [kb] = useState(() => client(args));
  const [at, setAt] = useState<string | null>(null);
  const company = fixtures(args.tenant).tenant;
  const follow = (e: MouseEvent<HTMLElement>) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>("a[href*='/clauses/'], a[href$='/wiki']");
    if (!link || (link.pathname.endsWith("/wiki") && !at)) return;
    e.preventDefault();
    const clause = link.pathname.includes("/clauses/") ? decodeURIComponent(link.pathname.split("/clauses/")[1]!) : null;
    // After the press has finished, as a navigation is: the link's own handler runs first.
    setTimeout(() => setAt(clause));
  };
  return (
    <KbClientProvider client={kb}>
      <AskKeepProvider company={args.tenant}>
        <div style={{ display: "contents" }} onClickCapture={follow}>
          <AppShell tenants={COMPANIES} tenant={args.tenant}>
            <div style={{ maxInlineSize: args.width }}>
              {at ? <ClausePage key={at} company={company} name={at} /> : <WikiPage key={args.tenant} company={company} demo={args.demo} />}
            </div>
          </AppShell>
        </div>
      </AskKeepProvider>
    </KbClientProvider>
  );
}

const meta: Meta<Args> = {
  title: "Wiki/Wiki page",
  parameters: { layout: "fullscreen", nextjs: { appDirectory: true, navigation: { pathname: sectionHref(HALDEN, "wiki") } } },
  args: { tenant: HALDEN, scenario: "ok" },
  argTypes: { fails: { control: false } },
  render: (args) => <WikiPageStory {...args} />,
};
export default meta;
type Story = StoryObj<Args>;

type Play = NonNullable<Story["play"]>;
const press = (policy: string): Play => async ({ canvasElement }) => {
  await userEvent.click(await within(canvasElement).findByRole("button", { name: new RegExp(`^${policy}`) }));
};
const search = (words: string): Play => async ({ canvasElement }) => {
  await userEvent.type(await within(canvasElement).findByRole("searchbox"), words);
};

export const Default: Story = {};
export const Selected: Story = { play: press("Refunds") };
/** Its title, "Return window for orders delivered before March 1, 2026", is the longest there is. */
export const LongestString: Story = { play: press("Returns") };
/** "Cookies" is the shortest rule title. */
export const ShortestContent: Story = { play: press("Privacy") };
export const LeastRoom: Story = { args: { width: "16rem" }, play: press("Returns") };
export const Searching: Story = { play: search("refund") };
/** A word nearly every rule has, so most of the wiki is listed at once. */
export const ManyItems: Story = { play: search("the") };
export const NoResults: Story = { play: search("lamp") };
export const NoResultsDemo: Story = { args: { demo: true }, play: search("lamp") };
export const SourcesDisagree: Story = { args: { unsettled: true }, play: press("Refunds") };
export const Settled: Story = { play: press("Refunds") };
/** Brightwater has a rule that needs review. */
export const NeedsReview: Story = { args: { tenant: "brightwater-labs" }, play: search("abroad") };
export const Loading: Story = { args: { scenario: "loading" } };
export const Empty: Story = { args: { scenario: "empty" } };
export const CantLoad: Story = { args: { fails: SERVER_ERROR } };
export const SignedOut: Story = { args: { fails: SIGNED_OUT } };
