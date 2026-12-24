/** The Ask page of a person's own company (docs/specs/empty-pages.md). What it answers is made up, and nothing reaches the network. */
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { LiveAsk } from "../../components/ask/LiveAsk.tsx";
import { OWN_COMPANY, sectionHref } from "../../components/shell/sections.ts";
import type { KbClient } from "../../lib/kb/client.ts";
import { SERVER_ERROR, SIGNED_OUT } from "../clause/scripted.ts";
import { answering, COMPANY, NO_RULES, NEWER, NONE, OwnCompany, READING, READING_MORE, readyBut, SAMPLES, type Look } from "../documents/own.tsx";

type Args = { looks: Look[]; kb?: Partial<KbClient>; lookMs?: number; /** The room the page has, when it is less than the screen's. */ width?: string };

const DAY = "2026-12-24";
const meta: Meta<Args> = {
  title: "Ask/Your company",
  parameters: { layout: "fullscreen", nextjs: { appDirectory: true, navigation: { pathname: sectionHref(OWN_COMPANY, "ask") } } },
  args: { looks: [readyBut()], kb: answering({ as_of: DAY, escalate_reason: "None of the documents Canon read mentions dogs or other animals." }) },
  argTypes: { looks: { control: false }, kb: { control: false } },
  render: ({ width, ...args }) => (
    <OwnCompany page="ask" {...args}>
      <div style={{ maxInlineSize: width }}><LiveAsk company={COMPANY} today={DAY} signedIn /></div>
    </OwnCompany>
  ),
};
export default meta;
type Story = StoryObj<Args>;

const LONGEST = `${"membership-terms-and-conditions-for-the-whole-family-".repeat(5).slice(0, 251)}.pdf`;

export const Default: Story = {};
export const Loading: Story = { args: { looks: ["never"] } };
export const Empty: Story = { args: { looks: [NONE] } };
export const StillReading: Story = { args: { looks: [READING] } };
/** The box comes by itself after five seconds. */
export const ReadingEnds: Story = { args: { looks: [READING, readyBut()] } };
/** The first reading ends, and gave no rule. */
export const ReadingGivesNothing: Story = { args: { looks: [READING, NO_RULES] } };
export const SignInEnds: Story = { args: { looks: [READING, SIGNED_OUT] } };
/** It can't find out how far Canon is any more. The box is there after about 15 seconds. */
export const ConnectionLost: Story = { args: { looks: [READING, "lost"] } };
export const NoRules: Story = { args: { looks: [NO_RULES] } };
export const ReadingMore: Story = { args: { looks: [READING_MORE] } };
/** The newer documents are done after five seconds. */
export const ReadingMoreEnds: Story = { args: { looks: [READING_MORE, readyBut("signed-waiver-scan.pdf")] } };
/** The same, and one of them has rules that the answer didn't know of. */
export const NewerRules: Story = { args: { looks: [READING_MORE, NEWER] } };
export const LookFailed: Story = { args: { looks: [SERVER_ERROR] } };
/** The first look fails, and a later one finds no documents. */
export const LookFailedOnce: Story = { args: { looks: [SERVER_ERROR, NONE] } };
/** Asking loses the connection while newer documents are read. */
export const AskLost: Story = { args: { looks: [READING_MORE, readyBut()], kb: { ask: () => Promise.reject(new TypeError("Failed to fetch")) } } };
export const Samples: Story = { args: { looks: [SAMPLES] } };
/** Ask anything: the documents were removed in another tab. */
export const GoneWhenAsked: Story = {
  args: { looks: [readyBut(), NONE], lookMs: 800, kb: { ask: async () => ({ ok: false, status: 409, state: "no_documents", error: "Your company has no documents yet. Add some, and Canon can answer from them." }) } },
};
/** Ask anything: another tab started over and is adding documents. The box is back after five seconds, with the question. */
export const ReadingWhenAsked: Story = {
  args: { looks: [readyBut(), READING, readyBut("old-lease.pdf")], kb: { ask: async () => ({ ok: false, status: 409, state: "still_reading", error: "Canon is still reading your documents. Ask again when they are ready." }) } },
};
/** Ask anything in the stories below. */
export const OneUnread: Story = { args: { looks: [readyBut("signed-waiver-scan.pdf")] } };
export const TwoUnread: Story = { args: { looks: [readyBut("signed-waiver-scan.pdf", "old-lease.pdf")] } };
export const ThreeUnread: Story = { args: { looks: [readyBut("signed-waiver-scan.pdf", "old-lease.pdf", "wall-photos.docx")] } };
export const LongestString: Story = { args: { looks: [readyBut(LONGEST)] } };
export const NoReason: Story = { args: { kb: answering({ as_of: DAY, escalate_reason: null }) } };
export const FailedCheck: Story = { args: { looks: [readyBut("signed-waiver-scan.pdf")], kb: answering({ as_of: DAY, grounding: { passed: false, attempts: 2, problems: ["A quote wasn't found."] } }) } };
export const LeastRoom: Story = { args: { looks: [SAMPLES], width: "16rem" } };
