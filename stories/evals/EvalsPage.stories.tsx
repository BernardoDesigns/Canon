/**
 * The Evals page inside the real app shell (docs/specs/s7-eval-score.md), in mock mode, on the saved live runs. Links to its
 * own views open in place, standing in for the router.
 */
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState, type MouseEvent } from "react";
import { evalsHref, placeOf, scoredRuns, type Result, type ScoredRun } from "../../components/evals/evals.ts";
import { EvalsPage } from "../../components/evals/EvalsPage.tsx";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { sectionHref } from "../../components/shell/sections.ts";
import type { KbClient } from "../../lib/kb/client.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures, type Scenario } from "../../lib/kb/fixtures/index.ts";
import type { EvalRunSummary } from "../../lib/kb/types.ts";
import { SERVER_ERROR, SIGNED_OUT } from "../clause/scripted.ts";

const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);
const HALDEN = "halden-goods";
const REAL = scoredRuns(fixtures(HALDEN).evalRuns);
const LATEST = REAL.at(-1)!;

/** The question the made-up results are about: today it passes, and its answer quotes the rule. */
const MADE_UP = "hg-06";

type Args = {
  tenant: string;
  scenario: Scenario;
  /** The view the page opens on, as the end of its address. */
  at: string;
  runs?: EvalRunSummary[];
  /** The failure the runs, or one run's questions, get the first time they are asked for. */
  fails?: typeof SERVER_ERROR;
  questions?: typeof SERVER_ERROR | "never";
  /** Changes one question's saved result, for what no run has shown. */
  made?: (r: Result) => Result;
};

function client({ tenant, scenario, runs, fails, questions, made }: Args): KbClient {
  const recorded = fixtureClient(tenant, scenario);
  let [failure, questionsFailure] = [fails, questions];
  return {
    ...recorded,
    evalRuns: async () => {
      if (!failure) return runs ? { ok: true, data: runs } : recorded.evalRuns();
      const reply = { ok: false as const, ...failure };
      failure = undefined;
      return reply;
    },
    evalRun: async (id) => {
      if (!questionsFailure) {
        const reply = await recorded.evalRun(id);
        return reply.ok && made ? { ok: true, data: { ...reply.data, results: reply.data.results.map((r) => (r.id === MADE_UP ? made(r) : r)) } } : reply;
      }
      if (questionsFailure === "never") return new Promise(() => {});
      const reply = { ok: false as const, ...questionsFailure };
      questionsFailure = undefined;
      return reply;
    },
  };
}

function EvalsPageStory(args: Args) {
  const [kb] = useState(() => client(args));
  const [url, setUrl] = useState(() => new URL(sectionHref(args.tenant, "evals") + args.at, "http://story"));
  const follow = (e: MouseEvent<HTMLElement>) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>("main a[href^='/']");
    if (!link) return;
    e.preventDefault();
    setUrl(new URL(link.href));
  };
  return (
    <KbClientProvider client={kb}>
      <AskKeepProvider company={args.tenant}>
        <div style={{ display: "contents" }} onClickCapture={follow}>
          <AppShell tenants={COMPANIES} tenant={args.tenant}>
            <EvalsPage company={fixtures(args.tenant).tenant} {...placeOf(url.searchParams)} />
          </AppShell>
        </div>
      </AskKeepProvider>
    </KbClientProvider>
  );
}

/** Made up, for what no real run has shown: a run after the latest one. */
const after = (score: Partial<ScoredRun["score"]>, summary: Partial<ScoredRun["summary"]> = {}): ScoredRun[] => [
  ...REAL,
  { ...LATEST, id: "made-up", started: "2026-12-24T09:00:00.000Z", score: { ...LATEST.score, added: 0, ...score }, summary: { ...LATEST.summary, ...summary } },
];
const question = (id: string, run?: number, company = HALDEN) => {
  const runs = scoredRuns(fixtures(company).evalRuns);
  return new URL(evalsHref(company, { question: id, run: run === undefined ? undefined : runs[run]!.id }), "http://story").search;
};
/** Made up: what the question would look like had it failed this way. */
const failed = (failures: string | string[], over: Partial<Result["answer"]> = {}, needs?: (rule: NonNullable<Result["trace"]>["needs"][number]) => NonNullable<Result["trace"]>["needs"]) => (r: Result): Result => ({
  ...r, pass: false, failures: [failures].flat(), answer: { ...r.answer, ...over },
  trace: { ...r.trace!, needs: needs ? r.trace!.needs.flatMap(needs) : r.trace!.needs, needs_all: Boolean(needs) },
});
const at = (run: ScoredRun, questions = false) => new URL(evalsHref(HALDEN, { run: run.id, questions }), "http://story").search;

const meta: Meta<Args> = {
  title: "Evals/Evals page",
  parameters: { layout: "fullscreen", nextjs: { appDirectory: true, navigation: { pathname: sectionHref(HALDEN, "evals") } } },
  args: { tenant: HALDEN, scenario: "ok", at: "" },
  argTypes: { runs: { control: false }, fails: { control: false }, questions: { control: false }, made: { control: false } },
  render: (args) => <EvalsPageStory {...args} />,
};
export default meta;
type Story = StoryObj<Args>;

/** The first run on Sonnet 5.6, up from the one before it. */
export const Default: Story = {};
export const OtherCompany: Story = { args: { tenant: "brightwater-labs" } };
export const WentUp: Story = { args: { runs: REAL.slice(0, 2) } };
export const WentDown: Story = { args: { runs: after({ score: 86, answered_right: 91, missed_handoffs: 5, moved: -10 }) } };
export const BelowZero: Story = { args: { runs: after({ score: -12, answered_right: 38, missed_handoffs: 50, moved: -108 }) } };
export const FirstRunOnly: Story = { args: { runs: REAL.slice(0, 1) } };
/** The same score as the run before, with new questions. */
export const NewQuestions: Story = { args: { at: at(REAL[5]!) } };
export const OlderRun: Story = { args: { at: at(REAL[1]!) } };
/** An address for a run that isn't there opens the latest. */
export const UnknownRun: Story = { args: { at: "?run=nope" } };
export const OtherCompanysDocuments: Story = { args: { runs: after({ moved: 0 }, { leak_test: "fail" }) } };
export const EveryQuestion: Story = { args: { at: "?show=questions" } };
export const OlderRunsQuestions: Story = { args: { at: at(REAL[0]!, true) } };
export const QuestionsLoading: Story = { args: { at: "?show=questions", questions: "never" } };
export const QuestionsFailed: Story = { args: { at: "?show=questions", questions: SERVER_ERROR } };
export const Loading: Story = { args: { scenario: "loading" } };
export const Empty: Story = { args: { scenario: "empty" } };
export const CantLoad: Story = { args: { fails: SERVER_ERROR } };
export const SignedOut: Story = { args: { fails: SIGNED_OUT, at: "?show=questions" } };

/** Why one question passed or failed (docs/specs/s8-eval-question.md). Real results from the saved runs, unless it says made up. */
export const QuestionNeverFound: Story = { args: { at: question("hg-08") } };
export const QuestionAnsweredFromOtherRules: Story = { args: { tenant: "brightwater-labs", at: question("bw-15", undefined, "brightwater-labs") } };
export const QuestionHadTheRule: Story = { args: { at: question("hg-01", 6) } };
export const QuestionQuotedTheRule: Story = { args: { at: question("hg-05", 0) } };
export const QuestionNoRuleNamed: Story = { args: { tenant: "brightwater-labs", at: question("bw-07", 2, "brightwater-labs") } };
export const QuestionShouldHaveHandedOff: Story = { args: { tenant: "brightwater-labs", at: question("bw-07", 0, "brightwater-labs") } };
export const QuestionPassed: Story = { args: { at: question("hg-06") } };
export const QuestionHandedOffRight: Story = { args: { at: question("hg-26") } };
export const QuestionFirstRun: Story = { args: { at: question("hg-08", 0) } };
export const QuestionNotInTheRun: Story = { args: { at: question("nope") } };
export const QuestionLoading: Story = { args: { at: question("hg-08"), questions: "never" } };
export const QuestionFailedToLoad: Story = { args: { at: question("hg-08"), questions: SERVER_ERROR } };
export const QuestionSignedOut: Story = { args: { at: question("hg-08"), questions: SIGNED_OUT } };
/** Made up: no run has quoted another company's document. */
export const QuestionLeak: Story = {
  args: {
    at: question(MADE_UP),
    made: failed("LEAK: cites raw/brightwater-labs/2026-11-20/made-up.md", {
      citations: [{ clause_id: "brightwater-labs/clauses/made-up@v1", quote: "These words are made up for this story.", source: "raw/brightwater-labs/2026-11-20/made-up.md", sources: ["raw/brightwater-labs/2026-11-20/made-up.md"], effective_from: "2026-01-01" }],
    }),
  },
};
/** Made up: every saved run got a usable reply. */
export const QuestionNoReply: Story = {
  args: {
    at: question(MADE_UP),
    made: failed("no answer: the reply was cut short", { answer: null, escalate: true, escalate_reason: "The model's reply couldn't be read.", citations: [], context_ids: [], grounding: { passed: false, attempts: 2, problems: ["No readable reply."] } }),
  },
};
/** Made up: a test that needs two rules, of which the search found one. */
export const QuestionFoundSome: Story = {
  args: { at: question(MADE_UP), made: failed("must cite every expected clause", {}, (rule) => [rule, { ...rule, id: "halden-goods/clauses/made-up@v1", title: "A second rule, made up", quote: "These words are made up for this story.", found: false, quoted: false }]) },
};
/** Made up: no saved run failed its quote check. */
export const QuestionQuoteCheck: Story = {
  args: {
    at: question(MADE_UP),
    made: failed("expected an answer, got an escalation (x)", { answer: null, escalate: true, escalate_reason: "Canon couldn't back an answer with exact quotes.", citations: [], grounding: { passed: false, attempts: 2, problems: ["Quote not found."] } }),
  },
};
/** Made up: the daily budget ran out before the model was asked. */
export const QuestionBudget: Story = {
  args: {
    at: question(MADE_UP),
    made: failed(["no answer: the daily budget ran out", "expected an answer, got an escalation (x)"], { answer: null, escalate: true, escalate_reason: "Canon has used its daily budget for live answers.", citations: [], grounding: { passed: false, attempts: 0, problems: [] } }),
  },
};
/** Asked about another day than most of its run. */
export const QuestionOtherDay: Story = { args: { at: question("hg-02") } };
/** The longest reason for a handoff in the saved runs. */
export const QuestionLongestReason: Story = { args: { at: question("hg-47", 5) } };
