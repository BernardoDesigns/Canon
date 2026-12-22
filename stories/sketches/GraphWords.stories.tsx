/**
 * Sketch round (docs/sketches/graph-view-words/): where a pressed rule's own words go in the Graph view. The shell and
 * the Graph view are the real ones, and only the words are new. Removed when the pick is built.
 */
import { Link as CarbonLink } from "@carbon/react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { userEvent, within } from "storybook/test";
import answer from "../../components/answer/answer.module.scss";
import { clauseHref } from "../../components/clause/clause.ts";
import { GraphPage } from "../../components/graph/GraphPage.tsx";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { sectionHref } from "../../components/shell/sections.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { WikiRule } from "../../lib/kb/types.ts";

const HALDEN = "halden-goods";
const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);

/** Where the words go: at the top of the list under the lanes, in a column on the right, or under the pressed page. */
type Place = "below" | "beside" | "in place";
type Args = { place: Place; press?: string };

/**
 * The column is 20rem wide, under the header, and always there, so that a press never moves the lanes. The list of links
 * moves into it. It needs Carbon's lg, 66rem: on anything narrower the words go under the lanes, as in opt-1.
 */
const BESIDE = `@media (min-width: 66rem) {
  .words-beside main > * { padding-inline-end: 21rem; }
  .words-beside [data-column] { position: fixed; inset-block: 3rem 0; inset-inline-end: 0; inline-size: 20rem;
    padding: var(--canon-space-stack); border-inline-start: 1px solid var(--canon-color-structural-border); }
  .words-beside [data-words] { position: fixed; inset-block-start: 3rem; inset-inline-end: 0; inline-size: 20rem; padding: var(--canon-space-stack); }
  .words-beside .cds--contained-list { position: fixed; inset-inline-end: 0; inline-size: calc(20rem - 1px); inset-block-start: var(--under-words); }
}`;

function Words({ rule, named }: { rule: WikiRule; named: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--canon-space-inline)", maxInlineSize: "40rem" }}>
      {named && <h2 className={answer.title}>{rule.title}</h2>}
      <figure className={answer.quote} style={{ margin: 0 }}>
        <div className={answer.partHead}><span className={answer.label}>Quoted from source</span></div>
        <blockquote className={answer.quoteText} style={{ margin: 0 }}>{rule.quote}</blockquote>
      </figure>
      <CarbonLink href={clauseHref(HALDEN, rule.id)}>Open this rule</CarbonLink>
    </div>
  );
}

function Sketch({ place }: Args) {
  const kb = useRef(fixtureClient(HALDEN, "ok")).current;
  const root = useRef<HTMLDivElement>(null);
  const [rules, setRules] = useState<WikiRule[]>([]);
  const [at, setAt] = useState<{ rule: WikiRule; host: HTMLElement } | null>(null);
  useEffect(() => void kb.wiki().then((reply) => reply.ok && setRules(reply.data)), [kb]);
  useEffect(() => {
    const el = root.current!;
    let host: HTMLElement | null = null;
    const follow = () => {
      const button = el.querySelector<HTMLElement>("[data-page][aria-pressed=true]");
      const rule = rules.find(({ id }) => id === button?.dataset.page);
      if ((host?.dataset.words ?? "") === (rule?.id ?? "")) return;
      host?.remove();
      host = null;
      if (!rule) return setAt(null);
      host = document.createElement("div");
      host.dataset.words = rule.id;
      if (place === "in place") button!.after(host);
      else el.querySelector(".cds--contained-list")!.before(host);
      setAt({ rule, host });
    };
    const watch = new MutationObserver(follow);
    watch.observe(el, { subtree: true, childList: true, attributeFilter: ["aria-pressed"] });
    return () => watch.disconnect();
  }, [rules, place]);
  useEffect(() => {
    if (!at || place !== "beside") return;
    root.current!.style.setProperty("--under-words", `${at.host.getBoundingClientRect().bottom}px`);
  }, [at, place]);
  return (
    <KbClientProvider client={kb}>
      <AskKeepProvider company={HALDEN}>
        {place === "beside" && <style>{BESIDE}</style>}
        <div ref={root} style={{ display: "contents" }} className={place === "beside" ? "words-beside" : ""}>
          <AppShell tenants={COMPANIES} tenant={HALDEN}>
            <GraphPage company={fixtures(HALDEN).tenant} policy="Returns" />
          </AppShell>
          {place === "beside" && (
            <aside data-column>{!at && <p className={answer.asOf}>Press a rule to read its words and see what it links to.</p>}</aside>
          )}
        </div>
        {at && createPortal(<Words rule={at.rule} named={place !== "in place"} />, at.host)}
      </AskKeepProvider>
    </KbClientProvider>
  );
}

const meta: Meta<Args> = {
  title: "Sketches/Graph view words",
  parameters: { layout: "fullscreen", nextjs: { appDirectory: true, navigation: { pathname: `${sectionHref(HALDEN, "wiki")}/graph` } } },
  args: { press: "Damaged or wrong items" },
  render: (args) => <Sketch {...args} />,
  play: async ({ canvasElement, args }) => {
    const pages = await within(canvasElement).findAllByRole("button", { name: args.press ?? "Return window" });
    if (args.press) await userEvent.click(pages[0]!);
  },
};
export default meta;
type Story = StoryObj<Args>;

/** opt-1: under the lanes, at the top of the list of links. */
export const Opt1Below: Story = { args: { place: "below" } };
/** opt-2: in a column on the right, with the list of links under the words. */
export const Opt2Beside: Story = { args: { place: "beside" } };
/** opt-3: in the lane, under the pressed page. */
export const Opt3InPlace: Story = { args: { place: "in place" } };
/** The first frame of opt-1 and opt-3: the page as it is today, nothing pressed. */
export const ArrivalToday: Story = { args: { place: "below", press: undefined } };
/** The first frame of opt-2: the column is there, and says what it is for. */
export const ArrivalBeside: Story = { args: { place: "beside", press: undefined } };
