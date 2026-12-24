/** The Wiki, Review and Evals pages of a person's own company (docs/specs/empty-pages.md). Nothing reaches the network. */
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { EvalsRoute } from "../../components/evals/EvalsRoute.tsx";
import { GraphPage } from "../../components/graph/GraphPage.tsx";
import { ReviewPage } from "../../components/review/ReviewPage.tsx";
import { OWN_COMPANY, sectionHref } from "../../components/shell/sections.ts";
import { WikiPage } from "../../components/wiki/WikiPage.tsx";
import type { KbClient } from "../../lib/kb/client.ts";
import { FIXTURE_TENANTS, fixtures } from "../../lib/kb/fixtures/index.ts";
import { SERVER_ERROR } from "../clause/scripted.ts";
import { COMPANY, NO_RULES, NONE, OwnCompany, READING, READING_MORE, readyBut, type Look } from "../documents/own.tsx";

const HALDEN = fixtures(FIXTURE_TENANTS[0]!);
const PAGES = {
  wiki: <WikiPage company={COMPANY} />,
  graph: <GraphPage company={COMPANY} />,
  review: <ReviewPage company={COMPANY} closed="own" />,
  question: <ReviewPage company={COMPANY} closed="own" question={HALDEN.questions[0]!.id} />,
};
type Args = { page: keyof typeof PAGES | "evals"; looks: Look[]; kb?: Partial<KbClient> };

const at = (section: "wiki" | "review" | "evals") => ({ nextjs: { appDirectory: true, navigation: { pathname: sectionHref(OWN_COMPANY, section) } } });
const meta: Meta<Args> = {
  title: "Shell/Your company",
  parameters: { layout: "fullscreen", ...at("wiki") },
  args: { page: "wiki", looks: [readyBut()] },
  argTypes: { page: { control: false }, looks: { control: false } },
  render: ({ page, looks, kb }) =>
    page === "evals" ? (
      <OwnCompany looks={looks}><EvalsRoute company={COMPANY} example={HALDEN.tenant} /></OwnCompany>
    ) : (
      <OwnCompany page={page === "wiki" || page === "graph" ? "wiki" : "review"} looks={looks} kb={kb}>{PAGES[page]}</OwnCompany>
    ),
};
export default meta;
type Story = StoryObj<Args>;

export const Wiki: Story = {};
export const WikiLoading: Story = { args: { looks: ["never"] } };
export const WikiEmpty: Story = { args: { looks: [NONE] } };
export const WikiStillReading: Story = { args: { looks: [READING] } };
/** The rules come by themselves after five seconds. */
export const WikiReadingEnds: Story = { args: { looks: [READING, readyBut()] } };
export const WikiNoRules: Story = { args: { looks: [NO_RULES] } };
export const WikiReadingMore: Story = { args: { looks: [READING_MORE] } };
export const WikiLookFailed: Story = { args: { looks: [SERVER_ERROR] } };
export const HowItsBuiltEmpty: Story = { args: { page: "graph", looks: [NONE] } };
export const Review: Story = { args: { page: "review" }, parameters: at("review") };
export const ReviewEmpty: Story = { args: { page: "review", looks: [NONE] }, parameters: at("review") };
export const ReviewStillReading: Story = { args: { page: "review", looks: [READING] }, parameters: at("review") };
export const ReviewNoRules: Story = { args: { page: "review", looks: [NO_RULES] }, parameters: at("review") };
export const ReviewQuestion: Story = { args: { page: "question" }, parameters: at("review") };
/** What isn't settled comes by itself after five seconds, and so does the table. */
export const ReviewReadingEnds: Story = { args: { page: "review", looks: [READING, readyBut()] }, parameters: at("review") };
export const HowItsBuiltReadingEnds: Story = { args: { page: "graph", looks: [READING, readyBut()] } };
/** The documents disagree on nothing. */
export const ReviewReadingEndsClear: Story = { args: { page: "review", looks: [READING, readyBut()], kb: { questions: async () => ({ ok: true, data: [] }) } }, parameters: at("review") };
export const ReviewReadingMore: Story = { args: { page: "review", looks: [READING_MORE] }, parameters: at("review") };
export const Evals: Story = { args: { page: "evals" }, parameters: at("evals") };
