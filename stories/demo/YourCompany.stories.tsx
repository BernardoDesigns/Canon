/// <reference path="./text.d.ts" />
/**
 * "Your company" in the read-only demo (docs/specs/demo-samples.md), inside the real app shell: the sample documents of a
 * made-up climbing gym, and the answers the real model gave about them once. Nothing here reaches the network.
 */
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { userEvent, within } from "storybook/test";
import { DemoAsk } from "../../components/ask/DemoAsk.tsx";
import type { DocumentsClient } from "../../components/documents/client.ts";
import { demoDocumentsClient } from "../../components/documents/demo.ts";
import { DocumentsPage } from "../../components/documents/DocumentsPage.tsx";
import type { Setup } from "../../components/documents/documents.ts";
import { NeedsDocuments } from "../../components/documents/NeedsDocuments.tsx";
import { EvalsRoute } from "../../components/evals/EvalsRoute.tsx";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { DemoProvider } from "../../components/providers/DemoProvider.tsx";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { OWN_COMPANY, sectionHref } from "../../components/shell/sections.ts";
import recordedText from "../../demo/mine/demo/responses.json?raw";
import runText from "../../demo/mine/evals/mine/runs/2026-12-24T20-22-18-468Z-anthropic.json?raw";
import setupText from "../../demo/mine/setup.json?raw";
import type { KbClient } from "../../lib/kb/client.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { DemoResponses, EvalRun, EvalRunSummary } from "../../lib/kb/types.ts";
import { SERVER_ERROR } from "../clause/scripted.ts";

const recorded = JSON.parse(recordedText) as DemoResponses;
const run = JSON.parse(runText) as EvalRun;
const setup = JSON.parse(setupText) as Setup;

const HALDEN = FIXTURE_TENANTS[0]!;
const OWN = { id: OWN_COMPANY, name: "Your company" };
const COMPANIES = [...FIXTURE_TENANTS.map((id) => fixtures(id).tenant), OWN];
const TODAY = "2026-12-24";
const RATE_LIMITED = { status: 429, state: "rate_limited" as const, error: "Too many requests.", retry_after_seconds: 42 };

type Failing = typeof SERVER_ERROR | typeof RATE_LIMITED;
type Args = {
  page: "documents" | "ask" | "evals";
  /** Which company's page. */
  tenant: string;
  /** Whether the visitor has added the documents before. */
  added: boolean;
  /** What getting the finished company from the server gets, instead of it. */
  fails?: Failing;
  /** What loading the questions gets, instead of them. */
  listFails?: Failing;
  /** The room the page has, when it is less than the screen's. */
  width?: string;
};

const server = (fails?: Failing): Pick<DocumentsClient, "look"> => ({
  look: async () => (fails ? { ok: false, ...fails } : { ok: true, data: setup }),
});

/** The recorded answers, as the demo's server gives them. */
const kbFor = (tenant: string, listFails?: Failing): KbClient => {
  const fixture = fixtureClient(HALDEN);
  if (tenant !== OWN_COMPANY) return fixture;
  return {
    ...fixture,
    // Which answers passed: the list shows no others.
    evalRuns: async () => ({ ok: true, data: [{ ...run, id: "run" } as unknown as EvalRunSummary] }),
    evalRun: async () => ({ ok: true, data: run }),
    demoQuestions: async () =>
      listFails ? { ok: false, ...listFails } : { ok: true, data: recorded.entries.map(({ question, as_of, recorded_at, answer }) => ({ question, as_of, recorded_at, escalate: answer.escalate, conflicts: answer.conflicts.length })) },
    ask: async ({ question, as_of }) => ({ ok: true, data: { clause_titles: {}, ...recorded.entries.find((e) => e.question === question && e.as_of === as_of)!.answer } }),
  };
};

function Demo({ page, tenant, fails, listFails, width }: Args) {
  const [kb] = useState(() => kbFor(tenant, listFails));
  const [client] = useState(() => demoDocumentsClient(server(fails)));
  const company = COMPANIES.find(({ id }) => id === tenant)!;
  return (
    <DemoProvider on>
      <KbClientProvider client={kb}>
        <AskKeepProvider company={tenant}>
          <AppShell tenants={COMPANIES} tenant={tenant}>
            <div style={{ maxInlineSize: width }}>
              {page === "documents" && <DocumentsPage company={company} client={client} />}
              {page === "evals" && <EvalsRoute company={company} example={COMPANIES[0]!} />}
              {page === "ask" && (
                <NeedsDocuments company={company} section="ask" client={client}>
                  <DemoAsk company={company} companies={COMPANIES} today={TODAY} />
                </NeedsDocuments>
              )}
            </div>
          </AppShell>
        </AskKeepProvider>
      </KbClientProvider>
    </DemoProvider>
  );
}

const meta: Meta<Args> = {
  title: "Demo/Your company",
  parameters: { layout: "fullscreen" },
  args: { page: "documents", tenant: OWN_COMPANY, added: false },
  // The mark is kept in the tab, so each story starts it over.
  beforeEach: async ({ args }) => {
    const client = demoDocumentsClient(server());
    await (args.added ? client.addSamples() : client.startOver());
    return () => void client.startOver();
  },
  render: (args) => <Demo {...args} />,
};
export default meta;
type Story = StoryObj<Args>;

const at = (page: Args["page"], args: Partial<Args> = {}, play?: Story["play"]): Story => ({
  args: { page, ...args },
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: sectionHref(args.tenant ?? OWN_COMPANY, page) } } },
  play,
});
const pick = (name: string): Story["play"] => async ({ canvasElement }) => {
  await userEvent.click((await within(canvasElement).findAllByRole("button", { name: new RegExp(`^${name}`) }))[0]!);
};

/** Press "Add the sample documents". */
export const DocumentsEmpty = at("documents");
export const DocumentsReady = at("documents", { added: true });
export const DocumentsLeastRoom = at("documents", { width: "16rem" });
export const DocumentsNotAdded = at("documents", { fails: SERVER_ERROR });
export const DocumentsTooManyRequests = at("documents", { fails: RATE_LIMITED });
export const AskEmpty = at("ask");
export const AskReady = at("ask", { added: true });
export const AskLeastRoom = at("ask", { added: true, width: "16rem" });
export const AskAnswered = at("ask", { added: true }, pick("How much is an Adult membership"));
export const AskDisagreement = at("ask", { added: true }, pick("How much notice do I need to cancel"));
export const AskHandedOff = at("ask", { added: true }, pick("Can I bring my dog"));
export const AskQuestionsNotLoaded = at("ask", { added: true, listFails: SERVER_ERROR });
export const EvalsEmpty = at("evals");
export const EvalsReady = at("evals", { added: true });
export const ExampleCompany = at("ask", { tenant: HALDEN });
export const ExampleCompanyAfter = at("ask", { tenant: HALDEN, added: true });
