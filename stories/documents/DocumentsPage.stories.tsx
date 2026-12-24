/**
 * The Documents page inside the real app shell (docs/specs/documents-page.md). The documents are the six of a made-up
 * climbing gym, and every count is made up too, but for the samples: those are what the model really found. The page is handed a client that plays
 * back these states, so no story can reach the network.
 */
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState, type MouseEvent } from "react";
import { LiveAsk } from "../../components/ask/LiveAsk.tsx";
import type { DocumentsClient } from "../../components/documents/client.ts";
import type { Refused, Setup, SetupDocument } from "../../components/documents/documents.ts";
import { DocumentsPage } from "../../components/documents/DocumentsPage.tsx";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { OWN_COMPANY, sectionHref } from "../../components/shell/sections.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { AskInput } from "../../lib/kb/types.ts";
import { SAMPLE_DOCUMENTS } from "./samples.ts";
import { SERVER_ERROR, SIGNED_OUT } from "../clause/scripted.ts";

const COMPANY = { id: OWN_COMPANY, name: "Your company" };
const COMPANIES = [...FIXTURE_TENANTS.map((id) => fixtures(id).tenant), COMPANY];

const doc = (name: string, more: Partial<SetupDocument> = {}): SetupDocument => ({ name, state: "read", reason: null, rules: 0, older: 0, gone: 0, left_out: 0, disagrees_with: [], picture_pages: [], ...more });
const unread = (name: string, reason: SetupDocument["reason"], more: Partial<SetupDocument> = {}) => doc(name, { state: "not-read", reason, ...more });
const setup = (state: Setup["state"], documents: SetupDocument[], more: Partial<Setup> = {}): Setup => ({ state, documents, answers: state === "ready", not_compared: null, spent_usd: 0, ...more });

const TERMS = doc("membership-terms.pdf", { rules: 9, picture_pages: [3, 4] });
const OLD_TERMS = doc("membership-terms-2025.pdf", { rules: 3, older: 3 });
const PASSES = doc("guest-passes.docx", { rules: 5, gone: 1 });
const RULES = doc("house-rules.html", { rules: 8, left_out: 1 });
const NOTES = doc("front-desk-notes.md", { rules: 1, disagrees_with: ["membership-terms.pdf"] });
const SCAN = unread("signed-waiver-scan.pdf", "pictures", { picture_pages: [1] });
const GYM = [TERMS, OLD_TERMS, PASSES, RULES, NOTES, SCAN];

const EMPTY = setup("empty", []);
const READY = setup("ready", GYM);
const readingUpTo = (done: number) => setup("reading", GYM.map((one, i) => (i < done ? { ...one, disagrees_with: [] } : doc(one.name, { state: i < done + 2 ? "reading" : "waiting" }))));
const COMPARING = setup("comparing", readingUpTo(6).documents);
const TEN = [...GYM, doc("birthday-parties.docx", { rules: 4 }), doc("youth-program.pdf", { rules: 6 }), doc("staff-handbook.pdf", { rules: 11, older: 2 }), doc("gear-rental.html", { rules: 2 })];
const LONGEST = `${"membership-terms-and-conditions-for-the-whole-family-".repeat(5).slice(0, 251)}.pdf`;
/** What the server answers for the samples, counts included: tests/engine/samples.test.ts keeps it the same. */
const SAMPLES = setup("ready", SAMPLE_DOCUMENTS, { samples: "2026-12-24" });
const REFUSED: Refused[] = [
  { name: "wall-map.png", reason: "unsupported" },
  { name: "insurance-policy.pdf", reason: "too-big" },
  { name: "house-rules.html", reason: "already-added" },
  { name: "price-list.pdf", reason: "too-many" },
];

type Failing = typeof SERVER_ERROR;
type Args = {
  /** Where the company stands when the page opens, and at each look after that. The last one stays. */
  looks: (Setup | Failing | "never" | "lost")[];
  /** What a drop plays back, a moment apart. "wait" never goes on. */
  drop: (Refused[] | Setup | Failing | "wait" | "lost")[];
  /** What adding the samples answers. */
  samples?: Setup | Failing | "never" | "added-and-lost" | ("lost" | "slow")[];
  /** How "Start over" goes. */
  emptying?: "fails" | "never";
  hosted?: boolean;
  /** The shell's Ask and Documents links go there and back. */
  pages?: boolean;
  /** The room the page has, when it is less than the screen's. */
  width?: string;
};

const pause = () => new Promise((resolve) => setTimeout(resolve, 600));
const never = () => new Promise<never>(() => {});
const lost = () => Promise.reject(new TypeError("Failed to fetch"));

/** `seen` hears each state the page is given. */
function scripted({ looks, drop, samples = SAMPLES, emptying }: Args, seen: (setup: Setup) => void): DocumentsClient {
  const left = [...looks];
  let last: Setup | undefined;
  const presses = Array.isArray(samples) ? [...samples] : [];
  return {
    async look() {
      const now = last ?? (left.length > 1 ? left.shift()! : left[0]!);
      if (now === "never") return never();
      if (now === "lost") return lost();
      if ("status" in now) return { ok: false, ...now };
      seen(now);
      return { ok: true, data: now };
    },
    async read(_, watch) {
      for (const step of drop) {
        await pause();
        if (step === "wait") return never();
        if (step === "lost") return lost();
        if (Array.isArray(step)) watch.refused(step);
        else if ("status" in step) return { ok: false, ...step };
        else {
          seen(step);
          watch.setup((last = step));
        }
      }
      return { ok: true, data: null };
    },
    async addSamples() {
      await pause();
      if (samples === "never") return never();
      if (presses.shift() === "lost") return lost();
      // Longer than the page waits before it asks again by itself.
      if (Array.isArray(samples)) await new Promise((resolve) => setTimeout(resolve, 6500));
      if (samples === "added-and-lost") seen((last = SAMPLES));
      if (samples === "added-and-lost") return lost();
      if (Array.isArray(samples)) return { ok: true, data: (last = SAMPLES) };
      if ("status" in samples) return { ok: false, ...samples };
      seen((last = samples));
      return { ok: true, data: samples };
    },
    async startOver() {
      await pause();
      if (emptying === "never") return never();
      if (emptying === "fails") return { ok: false, ...SERVER_ERROR };
      seen((last = EMPTY));
      return { ok: true, data: EMPTY };
    },
  };
}

/** How many questions were sent, for a test to read. */
const count = () => {
  const w = window as unknown as { asks?: number };
  w.asks = (w.asks ?? 0) + 1;
};

function DocumentsPageStory(args: Args) {
  const [{ client, kb }] = useState(() => {
    let answers = false;
    const recorded = fixtureClient(FIXTURE_TENANTS[0]!, "ok");
    return {
      client: scripted(args, (now) => (answers = now.answers)),
      // The shelf has books once there is something to answer from.
      kb: { ...recorded, ask: (input: AskInput) => (count(), recorded.ask(input)), wiki: async () => (answers ? recorded.wiki() : { ok: true as const, data: [] }) },
    };
  });
  const [asking, setAsking] = useState(false);
  const follow = (e: MouseEvent<HTMLElement>) => {
    const link = args.pages && (e.target as Element).closest<HTMLAnchorElement>("a[href$='/ask'], a[href$='/documents']");
    if (!link) return;
    e.preventDefault();
    setTimeout(() => setAsking(link.pathname.endsWith("/ask")));
  };
  return (
    <KbClientProvider client={kb}>
      <AskKeepProvider company={OWN_COMPANY}>
        <div style={{ display: "contents" }} onClickCapture={follow}>
          <AppShell tenants={COMPANIES} tenant={OWN_COMPANY}>
            <div style={{ maxInlineSize: args.width }}>
              {asking ? <LiveAsk company={COMPANY} today="2026-11-22" signedIn /> : <DocumentsPage company={COMPANY} client={client} hosted={args.hosted} />}
            </div>
          </AppShell>
        </div>
      </AskKeepProvider>
    </KbClientProvider>
  );
}

const meta: Meta<Args> = {
  title: "Documents/Documents page",
  parameters: { layout: "fullscreen", nextjs: { appDirectory: true, navigation: { pathname: sectionHref(OWN_COMPANY, "documents") } } },
  args: { looks: [READY], drop: [[], readingUpTo(0), readingUpTo(2), readingUpTo(5), COMPARING, READY] },
  argTypes: { looks: { control: false }, drop: { control: false } },
  render: (args) => <DocumentsPageStory {...args} />,
};
export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};
export const Loading: Story = { args: { looks: ["never"] } };
/** Drop or choose any files here to see the whole way from an empty company to a ready one. */
export const Empty: Story = { args: { looks: [EMPTY] } };
/** Drop or choose any files here: they never finish being sent. */
export const Sending: Story = { args: { looks: [EMPTY], drop: ["wait"] } };
/** Press "Add the sample documents". */
export const AddingSamples: Story = { args: { looks: [EMPTY], samples: "never" } };
export const SamplesReady: Story = { args: { looks: [SAMPLES] } };
export const SamplesAndOneOwn: Story = { args: { looks: [setup("ready", [...SAMPLE_DOCUMENTS, doc("birthday-parties.docx", { rules: 4 })])] } };
export const SamplesNotAdded: Story = { args: { looks: [EMPTY], samples: SERVER_ERROR } };
/** The server adds them, and its answer never arrives. */
export const SamplesReplyLost: Story = { args: { looks: [EMPTY], samples: "added-and-lost" } };
/** The first press and the look after it both fail. The second press is slow. */
export const SamplesSecondPress: Story = { args: { looks: [EMPTY, "lost"], samples: ["lost", "slow"] } };
/** Opened while another tab adds them. */
export const SamplesElsewhere: Story = { args: { looks: [{ ...SAMPLES, state: "reading", answers: false }, SAMPLES] } };
/** Another tab was faster. */
export const SamplesBusy: Story = { args: { looks: [EMPTY, readingUpTo(2)], samples: { status: 409, state: "busy", error: "Canon is still reading your documents." } } };
export const Reading: Story = { args: { looks: [readingUpTo(2)] } };
export const Comparing: Story = { args: { looks: [COMPARING] } };
export const Disagreement: Story = { args: { looks: [setup("ready", [TERMS, NOTES])] } };
export const FilesRefused: Story = { args: { drop: [REFUSED, READY] } };
export const RefusedAndFailed: Story = { args: { looks: [EMPTY], drop: [REFUSED, readingUpTo(1), setup("ready", [TERMS, unread("house-rules.html", "failed")])] } };
/** Ask, come back, drop files and leave while they are read. */
export const AskWhileReading: Story = { args: { pages: true, drop: [[], readingUpTo(5), "wait"] } };
export const NoRules: Story = {
  args: { looks: [setup("ready", [SCAN, unread("old-lease.pdf", "locked"), unread("wall-photos.docx", "empty"), unread("logo.html", "no-rules"), unread("staff-handbook.pdf", "too-long"), unread("prices.pdf", "damaged"), unread("minutes.md", "not-read")], { answers: false })] },
};
export const TenDocuments: Story = { args: { looks: [setup("ready", TEN)] } };
export const OneItem: Story = { args: { looks: [setup("ready", [doc("faq.md", { rules: 1 })])] } };
export const LongestString: Story = { args: { looks: [setup("ready", [doc(LONGEST, { rules: 9, disagrees_with: [LONGEST.replace("membership", "guest")] }), NOTES])] } };
export const LeastRoom: Story = { args: { width: "16rem" } };
/** The first look works, then none does until the fourth. */
export const ConnectionLost: Story = { args: { looks: [readingUpTo(2), "lost", "lost", READY] } };
/** Drop or choose any files here: the reply breaks off, and the page goes on by asking. */
export const ReplyBreaksOff: Story = { args: { looks: [EMPTY], drop: [[], readingUpTo(1), "lost"] } };
export const SignedOut: Story = { args: { looks: [SIGNED_OUT] } };
export const SignInEnds: Story = { args: { looks: [readingUpTo(2), SIGNED_OUT] } };
export const LoadFailed: Story = { args: { looks: [SERVER_ERROR, READY] } };
export const SendFailed: Story = { args: { looks: [EMPTY], drop: [SERVER_ERROR] } };
export const BusyElsewhere: Story = { args: { looks: [EMPTY, readingUpTo(2)], drop: [{ status: 409, state: "busy", error: "Canon is still reading the last documents." }] } };

/** What wasn't done, and why. Dates decide whether it says 7 or 8 PM. */
const out = (reason: SetupDocument["reason"]) => [TERMS, PASSES, RULES, doc("birthday-parties.docx", { state: "waiting", reason }), doc("youth-program.pdf", { state: "waiting", reason })];
export const SetupMoneyOut: Story = { args: { looks: [setup("ready", out("setup-budget"))] } };
export const DayMoneyOut: Story = { args: { looks: [setup("ready", out("daily-budget"))] } };
export const StoppedInTheMiddle: Story = { args: { looks: [setup("waiting", out(null))], drop: [readingUpTo(5), READY] } };
/** Stopped while comparing: all was read and there is nothing to answer from yet. */
export const StoppedWhileComparing: Story = { args: { looks: [setup("ready", [TERMS, PASSES], { answers: false })], drop: [COMPARING, READY] } };
export const SomeFailed: Story = { args: { looks: [setup("ready", [TERMS, PASSES, unread("house-rules.html", "failed"), unread("front-desk-notes.md", "failed")])], drop: [SERVER_ERROR] } };
export const NotCompared: Story = { args: { looks: [setup("ready", [TERMS, PASSES], { not_compared: { reason: "failed", documents: ["membership-terms.pdf", "guest-passes.docx"] } })] } };
export const PagesFailed: Story = { args: { looks: [setup("failed", [TERMS, PASSES], { answers: true })] } };
export const SeveralAtOnce: Story = {
  args: { looks: [setup("ready", [...out("daily-budget"), doc("staff-handbook.pdf", { state: "waiting", reason: "setup-budget" }), unread("gear-rental.html", "failed")], { not_compared: { reason: "daily-budget", documents: ["membership-terms.pdf"] } })] },
};

/** Press "Start over", then the red button. */
export const StartOver: Story = {};
export const StartingOver: Story = { args: { emptying: "never" } };
export const StartOverFails: Story = { args: { emptying: "fails" } };
export const HostedCopy: Story = { args: { hosted: true } };
