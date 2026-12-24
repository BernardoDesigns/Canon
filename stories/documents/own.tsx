/**
 * What the stories of a person's own company share: where its documents stand, and the page inside the real shell with a
 * client that plays that back. Not a story file, so Storybook does not list it.
 */
import { useState, type MouseEvent, type ReactNode } from "react";
import type { Setup, SetupDocument } from "../../components/documents/documents.ts";
import type { Filled } from "../../components/documents/empty.ts";
import { NeedsDocuments } from "../../components/documents/NeedsDocuments.tsx";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { OWN_COMPANY, SECTIONS } from "../../components/shell/sections.ts";
import type { KbClient } from "../../lib/kb/client.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { AskInput, TitledAnswer } from "../../lib/kb/types.ts";
import type { SERVER_ERROR } from "../clause/scripted.ts";
import { SAMPLE_DOCUMENTS } from "./samples.ts";

export const COMPANY = { id: OWN_COMPANY, name: "Your company" };
const COMPANIES = [...FIXTURE_TENANTS.map((id) => fixtures(id).tenant), COMPANY];

type Failing = typeof SERVER_ERROR;
export type Look = Setup | Failing | "never" | "lost";

const doc = (name: string, more: Partial<SetupDocument> = {}): SetupDocument => ({ name, state: "read", reason: null, rules: 9, older: 0, gone: 0, left_out: 0, disagrees_with: [], picture_pages: [], ...more });
const setup = (state: Setup["state"], documents: SetupDocument[], answers: boolean, more: Partial<Setup> = {}): Setup => ({ state, documents, answers, not_compared: null, spent_usd: 0, ...more });
const unread = (name: string) => doc(name, { state: "not-read", reason: "pictures", rules: 0 });
const TERMS = doc("membership-terms.pdf");

export const NONE = setup("empty", [], false);
export const READING = setup("reading", [TERMS, doc("guest-passes.docx", { state: "reading", rules: 0 })], false);
/** Newer documents are being read, and Canon answers from the earlier ones. */
export const READING_MORE = { ...READING, answers: true };
/** They are done, and gave rules of their own. */
export const NEWER = setup("ready", [TERMS, doc("guest-passes.docx")], true);
export const NO_RULES = setup("ready", [doc("logo.html", { state: "not-read", reason: "no-rules", rules: 0 })], false);
export const SAMPLES = setup("ready", SAMPLE_DOCUMENTS, true, { samples: "2026-12-24" });
/** `names` couldn't be read. One more had no rules in it, which isn't the same. */
export const readyBut = (...names: string[]) => setup("ready", [TERMS, ...names.map(unread), doc("logo.html", { state: "not-read", reason: "no-rules", rules: 0 })], true);

/** A question no rule settles, as the model hands it over. */
export const HANDED_OVER = fixtures("halden-goods").answers.find(({ answer }) => answer.escalate && answer.grounding.passed)!.answer;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** With no `page` it isn't about the documents, as on Evals. */
type Args = { page?: Filled; looks: Look[]; children: ReactNode; kb?: Partial<KbClient>; /** How long each look after the first takes. */ lookMs?: number };

/** `looks` is where the company stands at each look. The last one stays. The menu's links leave the page and come back to it. */
export function OwnCompany({ page, looks, kb, lookMs = 0, children }: Args) {
  const [{ client, data }] = useState(() => {
    const left = [...looks];
    const recorded = fixtureClient(FIXTURE_TENANTS[0]!);
    let answers = false;
    return {
      client: {
        look: async () => {
          const w = window as unknown as { looks?: number };
          w.looks = (w.looks ?? 0) + 1;
          if (w.looks > 1) await pause(lookMs);
          const now = left.length > 1 ? left.shift()! : left[0]!;
          if (now === "never") return new Promise<never>(() => {});
          if (now === "lost") throw new TypeError("Failed to fetch");
          if ("status" in now) {
            // Only the look fails. There is something to answer from.
            answers = true;
            return { ok: false as const, ...now };
          }
          answers = now.answers;
          return { ok: true as const, data: now };
        },
      },
      // The shelf has books once there is something to answer from.
      data: { ...recorded, wiki: async () => (answers ? recorded.wiki() : { ok: true as const, data: [] }), ...kb },
    };
  });
  const [here, setHere] = useState(true);
  const follow = (e: MouseEvent<HTMLElement>) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>("nav a");
    if (!link) return;
    e.preventDefault();
    setHere(link.textContent === SECTIONS.find((s) => s.id === page)?.label);
  };
  return (
    <KbClientProvider client={data}>
      <AskKeepProvider company={OWN_COMPANY}>
        <div style={{ display: "contents" }} onClickCapture={follow}>
          <AppShell tenants={COMPANIES} tenant={OWN_COMPANY}>
            {here && (page ? <NeedsDocuments company={COMPANY} section={page} client={client}>{children}</NeedsDocuments> : children)}
          </AppShell>
        </div>
      </AskKeepProvider>
    </KbClientProvider>
  );
}

/** Answers every question with `answer`, and counts them for a test to read. */
export const answering = (answer: Partial<TitledAnswer>): Partial<KbClient> => ({
  ask: async (input: AskInput) => {
    const w = window as unknown as { asks?: number };
    w.asks = (w.asks ?? 0) + 1;
    return { ok: true, data: { clause_titles: {}, ...HANDED_OVER, question: input.question, ...answer } as TitledAnswer };
  },
});
