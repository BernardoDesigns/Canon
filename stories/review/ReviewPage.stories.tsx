/**
 * The Review page inside the real app shell (docs/specs/s5-review-list.md), in mock mode. Links to its own steps and to a
 * clause open in place, standing in for the router, with what is held above the pages kept, as the layout does.
 */
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState, type MouseEvent } from "react";
import { ClausePage } from "../../components/clause/ClausePage.tsx";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import type { Settled } from "../../components/review/decide.ts";
import { Decide } from "../../components/review/Decide.tsx";
import { ReviewPage } from "../../components/review/ReviewPage.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { sectionHref } from "../../components/shell/sections.ts";
import type { KbClient } from "../../lib/kb/client.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures, type Scenario } from "../../lib/kb/fixtures/index.ts";
import type { OpenQuestion } from "../../lib/kb/types.ts";
import { SERVER_ERROR, SIGNED_OUT } from "../clause/scripted.ts";

const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);
const HALDEN = "halden-goods";
const BRIGHTWATER = "brightwater-labs";

/** Made up, for the states today's four real questions can't show. */
const made = (kind: OpenQuestion["kind"], id: string, title: string, note = "Two pages give different answers."): OpenQuestion => ({ id, kind, title, note, owner: "unassigned", status: "open", opened: "2026-11-24", sources: [], about: [] });
const MANY: OpenQuestion[] = [
  ...fixtures(HALDEN).questions,
  made("conflict", "return-shipping", "Is return shipping free, or does the customer pay?"),
  made("conflict", "sale-items", "Do sale items get 14 days or 30 days to be returned?"),
  made("conflict", "saturdays", "Is support open on Saturdays?"),
  made("missing-source", "warranty-terms", "What does the Warranty Terms document say?", "The returns policy mentions Warranty Terms that aren't among the documents."),
  made("missing-source", "wholesale", "What does the Wholesale Agreement say?", "The Terms mention a Wholesale Agreement that isn't among the documents."),
  made("planted-instructions", "size-guide", "Can the hidden instruction in the size guide be removed?", "The page has hidden text aimed at AI assistants. Canon didn't follow it."),
  made("gap", "address-change", "Can a customer change the address after ordering?", "No document covers it."),
  made("gap", "lost-parcel", "What happens when a parcel is marked delivered but never arrived?", "No document covers it."),
  made("gap", "repairs", "Are repairs offered after the return window?", "No document covers it."),
  made("gap", "two-codes", "Can two discount codes be used together?", "No document covers it."),
];
const LONGEST = made("gap", "longest", "When a customer in another country returns one item from an order that was paid for partly with a gift card and partly with a credit card, which of the two is refunded first, and who pays the duty and tax?", "No document covers it.");

type Args = {
  tenant: string;
  scenario: Scenario;
  /** The step the page opens on, as the end of its address. */
  at: string;
  questions?: OpenQuestion[];
  /** The failure the questions, or the quotes, get the first time they are asked for. */
  fails?: typeof SERVER_ERROR;
  quotes?: typeof SERVER_ERROR | "never";
  /** Settling a question, and how saving it goes the first time. "settled" opens with a decision already made. */
  settle?: "saves" | "never" | "settled" | typeof SERVER_ERROR;
  /** The room the page has, when it is less than the screen's. */
  width?: string;
};

function client({ tenant, scenario, questions, fails, quotes }: Args): KbClient {
  const recorded = fixtureClient(tenant, scenario);
  let [failure, quotesFailure] = [fails, quotes];
  return {
    ...recorded,
    questions: async () => {
      if (!failure) return questions ? { ok: true, data: questions } : recorded.questions();
      const reply = { ok: false as const, ...failure };
      failure = undefined;
      return reply;
    },
    wiki: async () => {
      if (!quotesFailure) return recorded.wiki();
      if (quotesFailure === "never") return new Promise(() => {});
      const reply = { ok: false as const, ...quotesFailure };
      quotesFailure = undefined;
      return reply;
    },
  };
}

/** Made up: nothing in the data has been settled. */
const SETTLED: Settled = { outcome: "source", source: "", why: "The Terms are what customers agree to at checkout.", by: "owner@example.com", at: "2026-12-23T12:00:00.000Z" };

function ReviewPageStory(args: Args) {
  const [settle] = useState(() => {
    let how = args.settle;
    if (!how) return undefined;
    return (question: OpenQuestion) => (
      <Decide
        question={question}
        settled={args.settle === "settled" ? { ...SETTLED, outcome: "source", source: question.sources[0]!.path } : undefined}
        onSave={async (decided) => {
          if (how === "never") return new Promise(() => {});
          const failure = typeof how === "object" ? how : undefined;
          how = "saves";
          return failure ? { ok: false, ...failure } : { ok: true, data: { ...decided, by: SETTLED.by, at: SETTLED.at } };
        }}
      />
    );
  });
  const [kb] = useState(() => client(args));
  const [url, setUrl] = useState(() => new URL(sectionHref(args.tenant, "review") + args.at, "http://story"));
  const company = fixtures(args.tenant).tenant;
  const follow = (e: MouseEvent<HTMLElement>) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>("main a[href^='/']");
    if (!link) return;
    e.preventDefault();
    // After the press has finished, as a navigation is: the link's own handler runs first.
    setTimeout(() => setUrl(new URL(link.href)));
  };
  const clause = url.pathname.split("/clauses/")[1];
  return (
    <KbClientProvider client={kb}>
      <AskKeepProvider company={args.tenant}>
        <div style={{ display: "contents" }} onClickCapture={follow}>
          <AppShell tenants={COMPANIES} tenant={args.tenant}>
            <div style={{ maxInlineSize: args.width }}>
              {clause ? (
                <ClausePage company={company} name={decodeURIComponent(clause)} />
              ) : (
                <ReviewPage company={company} reason={url.searchParams.get("reason") ?? undefined} question={url.searchParams.get("question") ?? undefined} settle={settle} />
              )}
            </div>
          </AppShell>
        </div>
      </AskKeepProvider>
    </KbClientProvider>
  );
}

const meta: Meta<Args> = {
  title: "Review/Review page",
  parameters: { layout: "fullscreen", nextjs: { appDirectory: true, navigation: { pathname: sectionHref(HALDEN, "review") } } },
  args: { tenant: HALDEN, scenario: "ok", at: "" },
  argTypes: { questions: { control: false }, settle: { control: false }, fails: { control: false }, quotes: { control: false } },
  render: (args) => <ReviewPageStory {...args} />,
};
export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};
export const OneItem: Story = { args: { at: "?reason=conflict" } };
export const SourcesDisagree: Story = { args: { at: "?question=refund-timing" } };
/** The gap has no document to name, so it is the least a question can show. */
export const NotCovered: Story = { args: { at: "?question=gift-cards" } };
export const MissingDocument: Story = { args: { tenant: BRIGHTWATER, at: "?question=remote-work-policy" } };
export const HiddenInstructions: Story = { args: { tenant: BRIGHTWATER, at: "?question=product-faq-instruction" } };
export const ManyItems: Story = { args: { questions: MANY } };
export const Selected: Story = { args: { questions: MANY, at: "?reason=conflict" } };
export const LongestString: Story = { args: { questions: [LONGEST], at: "?question=longest" } };
export const LeastRoom: Story = { args: { width: "16rem", at: "?question=refund-timing" } };
/** An address for a question that isn't there opens the first step. */
export const UnknownQuestion: Story = { args: { at: "?question=nope" } };
export const QuotesLoading: Story = { args: { at: "?question=refund-timing", quotes: "never" } };
export const QuotesFailed: Story = { args: { at: "?question=refund-timing", quotes: SERVER_ERROR } };
export const Loading: Story = { args: { scenario: "loading" } };
export const Empty: Story = { args: { scenario: "empty" } };
export const CantLoad: Story = { args: { fails: SERVER_ERROR } };
export const SignedOut: Story = { args: { fails: SIGNED_OUT, at: "?question=refund-timing" } };

/** Settling a question (docs/specs/s6a-decide.md). The app doesn't show it until decisions can be saved. */
export const Settle: Story = { args: { at: "?question=refund-timing", settle: "saves" } };
export const SettleGap: Story = { args: { at: "?question=gift-cards", settle: "saves" } };
export const SettleSaving: Story = { args: { at: "?question=refund-timing", settle: "never" } };
export const SettleFails: Story = { args: { at: "?question=refund-timing", settle: SERVER_ERROR } };
export const SettleRefused: Story = { args: { at: "?question=refund-timing", settle: { status: 403, state: "not_reviewer", error: "Only the knowledge base owner can record review decisions." } } };
export const AlreadySettled: Story = { args: { at: "?question=refund-timing", settle: "settled" } };
export const SettleLeastRoom: Story = { args: { width: "16rem", at: "?question=refund-timing", settle: "saves" } };
