/**
 * The clause panel beside an answer (docs/specs/s1c-clause-panel.md), on the read-only demo's Ask page inside the real app
 * shell, in mock mode. Each story picks a recorded question and presses a quote's name. The panel opens from 66rem wide, so
 * below that a story ends on the answer, which is what the page is there ("closed"). A link to a clause's own page is held
 * where a navigation would be, so that a story stays on the page.
 */
import { breakpoints } from "@carbon/layout";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState, type MouseEvent } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { DemoAsk } from "../../components/ask/DemoAsk.tsx";
import { openSources } from "../openSources.ts";
import { PANEL_MIN } from "../../components/clause/useQuoteLinks.ts";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { sectionHref } from "../../components/shell/sections.ts";
import { FIXTURE_TENANTS, fixtures } from "../../lib/kb/fixtures/index.ts";
import { SERVER_ERROR, SIGNED_OUT, scriptedClient, type Scripted } from "./scripted.ts";
import { longDate } from "../../components/answer/answer.ts";
import { recordedOn } from "../recordedOn.ts";
import { unsettle } from "../settled.ts";

const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);
const HALDEN = "halden-goods";
const TODAY = recordedOn(HALDEN);
const RETURNS = "How many days do I have to return something?";
const REFUNDS = "How long does it take to get my refund after you receive my return?";

type Args = Scripted & {
  /** The recorded question to pick, and a word of its note when the same words are recorded on two days. */
  question: string;
  asOf?: string;
  /** The quote's name on the answer that is pressed. */
  quote: string;
};

function PanelStory(args: Args) {
  const [client] = useState(() => scriptedClient(args));
  const hold = (e: MouseEvent<HTMLElement>) => (e.target as Element).closest("a[href*='/clauses/']") && e.preventDefault();
  return (
    <KbClientProvider client={client}>
      <AskKeepProvider company={args.tenant}>
        <div style={{ display: "contents" }} onClickCapture={hold}>
          <AppShell tenants={COMPANIES} tenant={args.tenant}>
            <DemoAsk company={fixtures(args.tenant).tenant} companies={COMPANIES} today={TODAY} />
          </AppShell>
        </div>
      </AskKeepProvider>
    </KbClientProvider>
  );
}

type Context = { canvasElement: HTMLElement; args: Args };

/** Picks the question, and with room for it presses the quote. Ends with the panel open and its title focused, or on the answer. */
const opened = async ({ canvasElement, args }: Context) => {
  const canvas = within(canvasElement);
  // The returns question is recorded on two days: the newest answer is the one in force.
  const day = args.asOf ?? (args.question === RETURNS ? longDate(TODAY) : "");
  const find = () => canvas.findAllByRole("button", { name: (name) => name.startsWith(args.question) && name.includes(day) }, { timeout: 1500 });
  // Six questions show first. The others are behind "Show all".
  const buttons = await find().catch(async () => {
    await userEvent.click(await canvas.findByRole("button", { name: "Show all" }));
    return find();
  });
  await userEvent.click(buttons[0]!);
  await openSources(canvasElement);
  const quote = await canvas.findByRole("link", { name: args.quote });
  if (!matchMedia(PANEL_MIN).matches) return;
  await userEvent.click(quote);
  const panel = await canvas.findByRole("complementary", { name: "Clause" });
  await waitFor(() => expect(within(panel).getByRole("heading", { level: 2 })).toHaveFocus());
};

const panelOf = (canvasElement: HTMLElement) => within(canvasElement).getByRole("complementary", { name: "Clause" });
const wide = () => matchMedia(PANEL_MIN).matches;

const meta: Meta<Args> = {
  title: "Clause/Clause panel",
  parameters: { layout: "fullscreen" },
  args: { tenant: HALDEN, replies: [], question: RETURNS, quote: "Return window, version 2" },
  argTypes: { replies: { control: false }, edit: { control: false } },
  render: (args) => <PanelStory {...args} />,
};
export default meta;
type Story = StoryObj<Args>;

const at = (story: Story = {}): Story => ({
  ...story,
  parameters: { kb: { tenant: story.args?.tenant ?? HALDEN }, nextjs: { appDirectory: true, navigation: { pathname: sectionHref(story.args?.tenant ?? HALDEN, "ask") } } },
  play: story.play ?? opened,
});

/** The clause in force that has an older version: its quote with the earlier one under it. One other wording. */
export const Default = at();
/** The version that was replaced, from the answer recorded in January: the newer one is under its quote. */
export const NewerVersion = at({ args: { quote: "Return window, version 1", asOf: "January 10" } });
export const SourcesDisagree = at({ args: { question: REFUNDS, asOf: "November 22", edit: unsettle, quote: "Refund timing (Terms of Service), version 1" } });
export const NoChange = at({ args: { question: "When will my sofa ship?", quote: "Processing times, version 1" } });
/** The clause has a policy, and here the policy is left out: nothing else moves. */
export const MissingOptionalFields = at({ args: { edit: (view) => ({ ...view, policy: null }) } });
export const ShortestContent = at({ args: { question: REFUNDS, asOf: "November 22", edit: unsettle, quote: "Refund timing (shipping page), version 1" } });
/** The data's longest quote, 174 characters, with the shipping page's under it. */
export const LongestString = at({ args: { question: REFUNDS, asOf: "November 22", edit: unsettle, quote: "Refund timing (Terms of Service), version 1" } });
/** The widest content, which the browser test shows in the narrowest room, 66rem, on a short screen. */
export const LeastRoom = at({ args: { question: REFUNDS, asOf: "November 22", edit: unsettle, quote: "Refund timing (Terms of Service), version 1" } });

/**
 * The same page in a frame exactly 66rem wide (Carbon's lg), the least room the panel has, whatever the screen: the
 * render tool takes 375, 768 and 1280 only. A frame has its own viewport, so the page's media queries and the fixed panel
 * answer to its width. It carries the page's theme.
 */
export const LeastRoomFramed = at({
  render: () => {
    // The frame gets this page's own address with another story's id, so it carries whatever the page was opened with.
    const query = new URLSearchParams(location.search);
    query.set("id", "clause-clause-panel--least-room");
    const src = `iframe.html?${query}`;
    return <iframe title="The page at 66rem" src={src} style={{ inlineSize: breakpoints.lg.width, blockSize: "50rem", maxInlineSize: "100%", border: 0, display: "block" }} />;
  },
  play: async ({ canvasElement }) => {
    if (!wide()) return;
    const frame = canvasElement.querySelector("iframe")!;
    await waitFor(() => expect(frame.contentDocument?.querySelector("aside[aria-label='Clause']")).not.toBeNull(), { timeout: 8000 });
  },
});

/** "Version 1" is pressed in the panel: the panel shows that clause, and its title has the focus. */
export const Swapped = at({
  play: async (context) => {
    await opened(context);
    if (!wide()) return;
    const panel = panelOf(context.canvasElement);
    await userEvent.click(within(panel).getByRole("link", { name: "Version 1" }));
    await waitFor(() => expect(within(panel).getByText(/^Newer version, from/)).toBeVisible());
    await waitFor(() => expect(within(panel).getByRole("heading", { level: 2 })).toHaveFocus());
  },
});

/** Another quote's name is pressed while the panel is open: its clause replaces the first, and the panel stays where it is. */
export const SwappedByAnotherQuote = at({
  play: async (context) => {
    await opened(context);
    if (!wide()) return;
    await userEvent.click(within(context.canvasElement).getByRole("link", { name: "Damaged or wrong items, version 1" }));
    await waitFor(() => expect(within(panelOf(context.canvasElement)).getByRole("heading", { level: 2, name: "Damaged or wrong items" })).toHaveFocus());
  },
});

/** Close is pressed: the panel goes, and the focus is on the quote's name that opened it. */
export const Closed = at({
  play: async (context) => {
    await opened(context);
    if (!wide()) return;
    await userEvent.click(within(panelOf(context.canvasElement)).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(within(context.canvasElement).queryByRole("complementary")).toBeNull());
    expect(within(context.canvasElement).getByRole("link", { name: context.args.quote })).toHaveFocus();
  },
});

export const Hover = at({
  play: async (context) => {
    await opened(context);
    if (wide()) await userEvent.hover(within(panelOf(context.canvasElement)).getByRole("button", { name: "Close" }));
  },
});

/** The keyboard goes back from the title to Close. */
export const Focus = at({
  play: async (context) => {
    await opened(context);
    if (!wide()) return;
    await userEvent.tab({ shift: true });
    expect(within(panelOf(context.canvasElement)).getByRole("button", { name: "Close" })).toHaveFocus();
  },
});

export const Loading = at({ args: { replies: ["nothing yet"] } });
export const CantLoad = at({ args: { replies: [SERVER_ERROR] } });
export const SignedOut = at({ args: { replies: [SIGNED_OUT] } });
