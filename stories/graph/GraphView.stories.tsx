/**
 * The Graph view inside the real app shell (docs/specs/s3c-graph-table.md), in mock mode. Its links to the Wiki and to a
 * clause page, and the Wiki's "See how it's built", open in place, standing in for the router.
 */
import { breakpoints } from "@carbon/layout";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useEffect, useState, type MouseEvent } from "react";
import { userEvent, within } from "storybook/test";
import { ClausePage } from "../../components/clause/ClausePage.tsx";
import { GraphPage } from "../../components/graph/GraphPage.tsx";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { sectionHref } from "../../components/shell/sections.ts";
import { WikiPage } from "../../components/wiki/WikiPage.tsx";
import type { KbClient } from "../../lib/kb/client.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures, type Scenario } from "../../lib/kb/fixtures/index.ts";
import { beforeAnswer } from "../settled.ts";
import { SERVER_ERROR } from "../clause/scripted.ts";

const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);
const HALDEN = "halden-goods";

type Args = {
  tenant: string;
  scenario: Scenario;
  policy: string;
  /** The failure the list gets the first time it is asked for. */
  fails?: typeof SERVER_ERROR;
  /** As it was before a person settled the refund timing disagreement. */
  unsettled?: boolean;
  /** Opens on the Wiki, on this policy, and not on the Graph view. */
  fromWiki?: boolean;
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

type At = { view: "graph" | "wiki"; policy: string } | { view: "clause"; name: string };

function GraphStory(args: Args) {
  const [kb] = useState(() => client(args));
  const [at, setAt] = useState<At>({ view: args.fromWiki ? "wiki" : "graph", policy: args.policy });
  const company = fixtures(args.tenant).tenant;
  const follow = (e: MouseEvent<HTMLElement>) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>("a[href*='/clauses/'], a[href*='/wiki?'], a[href*='/wiki/graph?']");
    if (!link) return;
    e.preventDefault();
    const policy = new URL(link.href).searchParams.get("policy")!;
    const next: At = link.pathname.includes("/clauses/")
      ? { view: "clause", name: decodeURIComponent(link.pathname.split("/clauses/")[1]!) }
      : { view: link.pathname.endsWith("/graph") ? "graph" : "wiki", policy };
    // After the press has finished, as a navigation is: the link's own handler runs first.
    setTimeout(() => {
      if (next.view !== "wiki") history.pushState(null, "");
      setAt(next);
    });
  };
  // The browser's Back from the Graph view or a rule brings the Wiki back with the props it had, as the router does.
  useEffect(() => {
    const back = () => setAt({ view: "wiki", policy: args.policy });
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, [args.policy]);
  return (
    <KbClientProvider client={kb}>
      <AskKeepProvider company={args.tenant}>
        <div style={{ display: "contents" }} onClickCapture={follow}>
          <AppShell tenants={COMPANIES} tenant={args.tenant}>
            {at.view === "clause" ? (
              <ClausePage key={at.name} company={company} name={at.name} />
            ) : at.view === "wiki" ? (
              <WikiPage company={company} policy={at.policy} />
            ) : (
              <GraphPage company={company} policy={at.policy} />
            )}
          </AppShell>
        </div>
      </AskKeepProvider>
    </KbClientProvider>
  );
}

const meta: Meta<Args> = {
  title: "Wiki/Graph view",
  parameters: { layout: "fullscreen", nextjs: { appDirectory: true, navigation: { pathname: `${sectionHref(HALDEN, "wiki")}/graph` } } },
  args: { tenant: HALDEN, scenario: "ok", policy: "Returns" },
  argTypes: { fails: { control: false } },
  render: (args) => <GraphStory {...args} />,
};
export default meta;
type Story = StoryObj<Args>;

const press = (rule: string): NonNullable<Story["play"]> => async ({ canvasElement }) => {
  // Below 42rem there is a message and no rule to press.
  if (!matchMedia(`(min-width: ${breakpoints.md.width})`).matches) return;
  await userEvent.click(await within(canvasElement).findByRole("button", { name: rule }));
};

/** Returns has the most: 7 rules from 2 sources, with one topic. */
export const Default: Story = {};
export const Selected: Story = { play: press("Return window") };
/** A rule the keyboard is on. */
export const Focus: Story = {
  play: async ({ canvasElement }) => {
    if (!matchMedia(`(min-width: ${breakpoints.md.width})`).matches) return;
    (await within(canvasElement).findByRole("button", { name: "Exchanges" })).focus();
  },
};
/** Its title, 54 characters, is the longest there is, and its source's is the longest of those. */
export const LongestString: Story = { play: press("Return window for orders delivered before March 1, 2026") };
/** "Cookies" is the shortest rule title. */
export const ShortestContent: Story = { args: { policy: "Privacy" }, play: press("Cookies") };
/** The one policy with a single rule is Brightwater's. */
export const OneItem: Story = { args: { tenant: "brightwater-labs", policy: "Expenses" } };
export const NothingRelated: Story = { args: { policy: "Warranty" } };
/** Refunds' two rules disagree, and nothing is related. */
export const SourcesDisagree: Story = { args: { policy: "Refunds", unsettled: true } };
/** The same two, and the person's answer that settled it. */
export const Settled: Story = { args: { policy: "Refunds" } };
/** A rule of another policy, named in one of these rules' plain words. */
export const RuleFromElsewhere: Story = { args: { tenant: "brightwater-labs", policy: "Information security" } };
export const FromTheWiki: Story = { args: { fromWiki: true } };
export const Loading: Story = { args: { scenario: "loading" } };
export const Empty: Story = { args: { scenario: "empty" } };
export const CantLoad: Story = { args: { fails: SERVER_ERROR } };
