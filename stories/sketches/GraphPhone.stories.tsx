/**
 * Sketch round (docs/sketches/graph-view-phone/): what the Graph view shows below 42rem, where its lanes don't fit.
 * The shell, the Wiki and the empty state are the real ones. Removed when the pick is built.
 */
import { Button, Link as CarbonLink } from "@carbon/react";
import { Copy } from "@carbon/icons-react";
import { Laptop } from "@carbon/pictograms-react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { within } from "storybook/test";
import graph from "../../components/graph/graph.module.scss";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { EmptyState } from "../../components/shell/EmptyState.tsx";
import { SECTIONS, sectionHref } from "../../components/shell/sections.ts";
import { WikiPage } from "../../components/wiki/WikiPage.tsx";
import { FIXTURE_TENANTS, fixtures } from "../../lib/kb/fixtures/index.ts";

const HALDEN = "halden-goods";
const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);
const company = fixtures(HALDEN).tenant;
const LARGER = {
  ...SECTIONS.find((s) => s.id === "wiki")!,
  label: "View this from a larger screen",
  pictogram: Laptop,
  description: "Open it on a desktop or laptop to see how Returns is built.",
};

const Shell = ({ children }: { children: React.ReactNode }) => (
  <AskKeepProvider company={HALDEN}>
    <AppShell tenants={COMPANIES} tenant={HALDEN}>{children}</AppShell>
  </AskKeepProvider>
);

const Message = ({ copy = false }) => (
  <Shell>
    <CarbonLink className={graph.back} href={`${sectionHref(HALDEN, "wiki")}?policy=Returns`}>Back to the Wiki</CarbonLink>
    <EmptyState section={LARGER} tenantName={company.name} note={copy ? "Send yourself the link and pick it up there." : ""} />
    {copy && <Button kind="tertiary" renderIcon={Copy} style={{ marginBlockStart: "calc(var(--canon-space-block) * -1)" }}>Copy link</Button>}
  </Shell>
);

const meta: Meta = {
  title: "Sketches/Graph view on a phone",
  parameters: { layout: "fullscreen", nextjs: { appDirectory: true, navigation: { pathname: `${sectionHref(HALDEN, "wiki")}/graph` } } },
};
export default meta;

/** The Wiki as it is today, one press before the message. */
export const Wiki: StoryObj = { render: () => <Shell><WikiPage company={company} policy="Returns" /></Shell> };
/** opt-1: the message, and the way back. */
export const Opt1Message: StoryObj = { render: () => <Message /> };
/** opt-2: the message with one thing to do about it. */
export const Opt2CopyLink: StoryObj = { render: () => <Message copy /> };
/** opt-3: the Wiki says it before the press, so there is no link to a page that can't be used. */
export const Opt3SaidOnTheWiki: StoryObj = {
  ...Wiki,
  play: async ({ canvasElement }) => {
    const link = await within(canvasElement).findByRole("link", { name: "See how it's built" });
    const line = document.createElement("p");
    line.textContent = "See how it's built on a desktop or laptop.";
    line.style.color = "var(--canon-color-text-muted)";
    link.replaceWith(line);
  },
};
