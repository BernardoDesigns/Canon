/**
 * The Evals page inside the real app shell (docs/specs/s7-eval-score.md), in mock mode, on the saved live runs. Links to its
 * own views open in place, standing in for the router.
 */
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState, type MouseEvent } from "react";
import { evalsHref, placeOf, scoredRuns, type ScoredRun } from "../../components/evals/evals.ts";
import { EvalsPage } from "../../components/evals/EvalsPage.tsx";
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

type Args = {
  tenant: string;
  scenario: Scenario;
  /** The view the page opens on, as the end of its address. */
  at: string;
  runs?: EvalRunSummary[];
  /** The failure the runs, or one run's questions, get the first time they are asked for. */
  fails?: typeof SERVER_ERROR;
  questions?: typeof SERVER_ERROR | "never";
};

function client({ tenant, scenario, runs, fails, questions }: Args): KbClient {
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
      if (!questionsFailure) return recorded.evalRun(id);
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
      <div style={{ display: "contents" }} onClickCapture={follow}>
        <AppShell tenants={COMPANIES} tenant={args.tenant}>
          <EvalsPage company={fixtures(args.tenant).tenant} {...placeOf(url.searchParams)} />
        </AppShell>
      </div>
    </KbClientProvider>
  );
}

/** Made up, for what no real run has shown: a run after the latest one. */
const after = (score: Partial<ScoredRun["score"]>, summary: Partial<ScoredRun["summary"]> = {}): ScoredRun[] => [
  ...REAL,
  { ...LATEST, id: "made-up", started: "2026-12-24T09:00:00.000Z", score: { ...LATEST.score, added: 0, ...score }, summary: { ...LATEST.summary, ...summary } },
];
const at = (run: ScoredRun, questions = false) => new URL(evalsHref(HALDEN, { run: run.id, questions }), "http://story").search;

const meta: Meta<Args> = {
  title: "Evals/Evals page",
  parameters: { layout: "fullscreen", nextjs: { appDirectory: true, navigation: { pathname: sectionHref(HALDEN, "evals") } } },
  args: { tenant: HALDEN, scenario: "ok", at: "" },
  argTypes: { runs: { control: false }, fails: { control: false }, questions: { control: false } },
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
