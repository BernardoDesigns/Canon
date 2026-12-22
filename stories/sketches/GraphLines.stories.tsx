/**
 * Sketch round (docs/sketches/graph-view-lines/): how the Graph view draws its links when there are many. The shell, the
 * page's header, the page buttons, the list of links and the data are the real ones. The board between them is new, and
 * so is the column with the pressed rule's words (docs/sketches/graph-view-words/). Removed when the pick is built.
 */
import { Link as CarbonLink, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@carbon/react";
import { CheckmarkFilled, Link as LinkIcon, WarningAlt } from "@carbon/icons-react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import answer from "../../components/answer/answer.module.scss";
import { clauseHref } from "../../components/clause/clause.ts";
import { GraphPage } from "../../components/graph/GraphPage.tsx";
import { byCanon, lanesOf, linksOf, type Lanes, type Page } from "../../components/graph/graph.ts";
import styles from "../../components/graph/graph.module.scss";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { sectionHref } from "../../components/shell/sections.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { WikiRule } from "../../lib/kb/types.ts";

const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);

type Way = "today" | "quiet" | "trunks" | "groups" | "table" | "marks";
type Args = { way: Way; tenant: string; policy: string; press?: string };

const LOOK = `
  .lines-sketch main > * { padding-inline-end: 21rem; }
  .lines-sketch [data-column] { position: fixed; inset-block: 3rem 0; inset-inline-end: 0; inline-size: 20rem; overflow: auto;
    padding: var(--canon-space-stack); border-inline-start: 1px solid var(--canon-color-structural-border); display: flex; flex-direction: column; gap: var(--canon-space-inline); }
  .lines-sketch .cds--contained-list { position: fixed; inset-inline-end: 0; inline-size: calc(20rem - 1px); inset-block-start: var(--under-words, 6rem); }
  .lines-sketch [data-real-board] > :not([data-sketch]) { display: none; }
  .lines-sketch [data-real-board] { display: block; }
  .lines-sketch [data-sketch] { position: relative; display: grid; }
  .lines-sketch [data-sketch] h2 { margin-block-end: var(--canon-space-control-gap); }
  .lines-sketch [data-stack] { display: flex; flex-direction: column; gap: var(--canon-space-control-gap); }
  .lines-sketch [data-group] { display: flex; flex-direction: column; gap: 4px; padding: 8px 8px 8px 16px; background: var(--canon-color-quote-surface); }
  .lines-sketch [data-count] { display: block; color: var(--canon-color-text-muted); font-size: 0.75rem; font-weight: 400; }
  .lines-sketch [data-sketch] :is(th, th *) { word-break: normal; overflow-wrap: normal; hyphens: none; }
  .lines-sketch [data-sketch] tr:nth-child(2) > th { padding-block: 0 0.75rem; vertical-align: bottom; }
  .lines-sketch [data-sketch] td { vertical-align: middle; }
  .lines-sketch [data-sketch] td svg { display: block; }`;

type Box = { left: number; right: number; top: number; bottom: number; y: number };

/** The rules that have the very same sources and related pages, together, in the order they first come. */
function groupsOf(lanes: Lanes): Page[][] {
  const groups = new Map<string, Page[]>();
  for (const rule of lanes.rules) {
    const key = lanes.links.filter((l) => l.from === rule.id && ["Quoted from", "Tied together by Canon"].includes(l.kind)).map((l) => l.to).sort().join();
    groups.set(key, [...(groups.get(key) ?? []), rule]);
  }
  return [...groups.values()];
}

/** The new board: `ends` is what a line reaches on the rules' side, a rule or a group of rules. */
function Board({ lanes, way, pressed, press }: { lanes: Lanes; way: Way; pressed: string | null; press: (id: string) => void }) {
  const board = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<Record<string, Box>>({});
  useLayoutEffect(() => {
    const el = board.current;
    if (!el) return;
    const measure = () => {
      const o = el.getBoundingClientRect();
      setAt(Object.fromEntries([...el.querySelectorAll<HTMLElement>("[data-end]")].map((n) => {
        const r = n.getBoundingClientRect();
        return [n.dataset.end!, { left: r.left - o.left, right: r.right - o.left, top: r.top - o.top, bottom: r.bottom - o.top, y: r.top - o.top + r.height / 2 }];
      })));
    };
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [lanes, way]);

  const near = pressed ? new Set([pressed, ...linksOf(lanes, pressed).map(({ page }) => page.id)]) : null;
  const node = (page: Page, count?: string) => {
    const look = !near ? "" : pressed === page.id ? styles.pressed : near.has(page.id) ? styles.linked : styles.dimmed;
    return (
      <button key={page.id} type="button" data-end={page.id} className={`${styles.node} ${look}`} aria-pressed={pressed === page.id} onClick={() => press(page.id)}>
        {page.name}
        {count && <span data-count>{count}</span>}
      </button>
    );
  };

  const groups = way === "groups" ? groupsOf(lanes) : lanes.rules.map((rule) => [rule]);
  const endOf = (rule: string) => (way === "groups" ? `group:${groups.findIndex((g) => g.some(({ id }) => id === rule))}` : rule);
  const between = lanes.links.filter((l) => [l.from, l.to].every((id) => lanes.rules.some((r) => r.id === id)));
  const count = (id: string) => {
    const mine = linksOf(lanes, id).length;
    return way === "quiet" ? (mine === 1 ? "1 link" : `${mine} links`) : undefined;
  };

  /** Every page a rule links to outside the lane, with the rules' ends it reaches. */
  const hubs = [...lanes.sources, lanes.policy, ...lanes.related].map((hub) => {
    const mine = lanes.links.filter((l) => (l.from === hub.id || l.to === hub.id) && !between.includes(l));
    const rules = mine.map((l) => (l.from === hub.id ? l.to : l.from));
    return { hub, canon: mine.some((l) => byCanon(l.kind)), left: lanes.sources.includes(hub), rules, ends: [...new Set(rules.map(endOf))] };
  });
  const left = hubs.filter((h) => h.left);
  const right = hubs.filter((h) => !h.left);
  const toAll = ({ rules }: { rules: string[] }) => lanes.rules.length > 1 && new Set(rules).size === lanes.rules.length;

  const paths: React.ReactNode[] = [];
  const draw = (key: string, d: string, canon: boolean, strength: string) => paths.push(<path key={key} d={d} className={`${canon ? styles.canon : styles.quote} ${strength}`} />);
  const ready = Object.keys(at).length > 0;
  if (ready) {
    const frame = at.lane!;
    for (const side of [left, right]) {
      // The pages that only some rules link to branch, each from an upright of its own in the gap.
      const some = side.filter((h) => way === "quiet" || !toAll(h));
      side.forEach((each) => {
        const { hub, canon, rules, ends, left: isLeft } = each;
        const h = at[hub.id];
        if (!h || !ends.length) return;
        const i = some.indexOf(each);
        const [x0, x1] = isLeft ? [h.right, frame.left] : [frame.right, h.left];
        const up = i < 0 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * (isLeft ? i + 1 : some.length - i)) / (some.length + 1);
        const meets = (end: string) => at[end]!.y + (i - (some.length - 1) / 2) * 10;
        const mine = pressed === hub.id;
        const hit = pressed !== null && rules.includes(pressed);
        const base = !pressed ? "" : mine || (i < 0 && hit) ? styles.strong! : styles.faint!;
        if (way === "quiet") {
          if (!mine && !hit) return;
          for (const end of mine ? ends : [pressed!]) {
            const y = at[end]!.y + (hit ? (i - (some.length - 1) / 2) * 10 : 0);
            const edge = isLeft ? at[end]!.left : at[end]!.right;
            const from = isLeft ? h.right : h.left;
            draw(`${hub.id}${end}`, `M${from},${h.y} C${(from + edge) / 2},${h.y} ${(from + edge) / 2},${y} ${edge},${y}`, canon, styles.strong!);
          }
          return;
        }
        if (i < 0) {
          // Every rule links to it: one line, to the frame round them all. It leaves the page clear of any branch.
          const taken = some.flatMap((s) => s.ends.map((end) => at[end]!.y + (some.indexOf(s) - (some.length - 1) / 2) * 10));
          const steps = [0, 8, -8, 16, -16, 24, -24];
          const y = h.y + (steps.find((step) => Math.abs(step) < (h.bottom - h.top) / 2 - 4 && taken.every((t) => Math.abs(t - h.y - step) >= 14)) ?? 0);
          const inside = Math.min(Math.max(y, frame.top + 16), frame.bottom - 16);
          draw(`${hub.id}-all`, isLeft ? `M${x0},${y} H${up} V${inside} H${x1}` : `M${x1},${y} H${up} V${inside} H${x0}`, canon, base);
          return;
        }
        const edge = (end: string) => (isLeft ? at[end]!.left : at[end]!.right);
        // Straight across when a branch is almost level with the page.
        const out = ends.map(meets).find((y) => Math.abs(y - h.y) < 10) ?? h.y;
        const ys = [out, ...ends.map(meets)];
        draw(`${hub.id}-up`, `M${up},${Math.min(...ys)} V${Math.max(...ys)}`, canon, base);
        draw(`${hub.id}-hub`, `M${isLeft ? x0 : x1},${out} H${up}`, canon, base);
        for (const end of ends) draw(`${hub.id}-${end}`, `M${up},${meets(end)} H${edge(end)}`, canon, base);
        if (hit) {
          const end = endOf(pressed!);
          draw(`${hub.id}-hit`, `M${isLeft ? x0 : x1},${out} H${up} V${meets(end)} H${edge(end)}`, canon, styles.strong!);
        }
      });
    }
    // Two rules that link to each other: a bracket at their left, inside the frame.
    between.forEach((l, i) => {
      const [a, b] = [at[l.from], at[l.to]].sort((m, n) => (m?.top ?? 0) - (n?.top ?? 0));
      if (!a || !b) return;
      const mine = [l.from, l.to].includes(pressed ?? "");
      if (way === "quiet" && !mine) return;
      const x = Math.min(a.left, b.left) - 8 - i * 6;
      const off = 14 - i * 6;
      draw(`${l.from}${l.to}${l.kind}`, `M${a.left},${a.y + off} H${x} V${b.y - off} H${b.left}`, true, !pressed ? "" : mine ? styles.strong! : styles.faint!);
    });
  }

  if (way === "table") return <Dots lanes={lanes} hubs={hubs} pressed={pressed} press={press} />;

  const framed = way !== "quiet";
  return (
    <div ref={board} data-sketch style={{ gridTemplateColumns: "minmax(0, 11fr) minmax(0, 15fr) minmax(0, 11fr)", columnGap: "3.5rem" }}>
      <svg className={styles.lines} aria-hidden>{paths}</svg>
      <h2 className={answer.label}>Sources</h2>
      <h2 className={answer.label}>Rules</h2>
      <h2 className={answer.label}>Policy</h2>
      <div data-stack style={{ alignSelf: "center" }}>{lanes.sources.map((page) => node(page, count(page.id)))}</div>
      <div data-stack data-end="lane" style={framed ? { padding: "1rem 1rem 1rem 1.5rem", border: "1px solid var(--canon-color-structural-border)" } : {}}>
        {way === "groups"
          ? groups.map((group, i) => <div key={i} data-group data-end={`group:${i}`}>{group.map((page) => node(page))}</div>)
          : lanes.rules.map((page) => node(page, count(page.id)))}
      </div>
      <div data-stack style={{ justifyContent: "space-between", paddingBlock: framed ? "1rem" : 0 }}>
        <div data-stack>{node(lanes.policy, count(lanes.policy.id))}</div>
        <div data-stack>
          <h2 className={answer.label} style={{ margin: 0 }}>Related</h2>
          {lanes.related.length ? lanes.related.map((page) => node(page, count(page.id))) : <p className={answer.asOf}>Nothing related here</p>}
        </div>
      </div>
      {framed && hubs.some(toAll) && <p className={answer.label} style={{ gridColumn: 2, marginBlockStart: "0.75rem" }}>A line to the frame links every rule.</p>}
    </div>
  );
}

/** No lines: a row per rule, a column per page it can link to, and a mark where they do. */
function Dots({ lanes, hubs, pressed, press }: { lanes: Lanes; hubs: { hub: Page; canon: boolean; rules: string[] }[]; pressed: string | null; press: (id: string) => void }) {
  const mark = (canon: boolean) => (
    <svg width="16" height="16" aria-label={canon ? "Canon's link" : "Backed by a quote"}>
      <circle cx="8" cy="8" r="5" style={canon ? { fill: "none", stroke: "var(--canon-color-info)", strokeWidth: 2, strokeDasharray: "3 2" } : { fill: "var(--canon-color-text)" }} />
    </svg>
  );
  return (
    <div data-sketch style={{ display: "block" }}>
      <Table size="lg" aria-label="Rules and what they link to">
        <TableHead>
          <TableRow>
            <TableHeader>Rule</TableHeader>
            {hubs.map(({ hub }) => <TableHeader key={hub.id}>{hub.name}</TableHeader>)}
          </TableRow>
        </TableHead>
        <TableBody>
          {lanes.rules.map((rule) => (
            <TableRow key={rule.id} isSelected={pressed === rule.id} onClick={() => press(rule.id)} data-end={rule.id}>
              <TableCell>{pressed === rule.id ? <strong>{rule.name}</strong> : rule.name}</TableCell>
              {hubs.map(({ hub, canon, rules }) => <TableCell key={hub.id}>{rules.includes(rule.id) && mark(canon)}</TableCell>)}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/**
 * opt-4 after the pick: a check mark and a link mark in place of the dots, a heading over each kind of column, and a
 * legend. Every rule is part of the policy the page is about, so that column is gone. A clash of sources is said in words.
 */
function Marks({ lanes, pressed, press }: { lanes: Lanes; pressed: string | null; press: (id: string) => void }) {
  const linked = (rule: string, page: string) => lanes.links.some(({ from, to }) => [from, to].includes(rule) && [from, to].includes(page));
  const quoted = <CheckmarkFilled aria-label="Quoted" style={{ display: "block" }} />;
  const canon = <LinkIcon aria-label="Related" style={{ display: "block", color: "var(--canon-color-info)" }} />;
  const line = { borderInlineStart: "1px solid var(--canon-color-structural-border)" };
  return (
    <div data-sketch style={{ display: "block" }}>
      <ul style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem 1.5rem", marginBlockEnd: "1rem" }}>
        <li className={answer.label} style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>{quoted} Quoted word for word from this source</li>
        {lanes.related.length > 0 && <li className={answer.label} style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>{canon} Related. Canon made this link, no quote says it</li>}
      </ul>
      <Table size="lg" aria-label="Where each rule comes from">
        <TableHead>
          <TableRow>
            <TableHeader style={{ inlineSize: "38%" }}>{""}</TableHeader>
            <TableHeader colSpan={lanes.sources.length}>Quoted from</TableHeader>
            {lanes.related.length > 0 && <TableHeader colSpan={lanes.related.length} style={line}>Related to</TableHeader>}
          </TableRow>
          <TableRow>
            <TableHeader>Rule</TableHeader>
            {lanes.sources.map(({ id, name }) => <TableHeader key={id}><span style={{ fontWeight: 400 }}>{name}</span></TableHeader>)}
            {lanes.related.map(({ id, name }, i) => <TableHeader key={id} style={i ? {} : line}><span style={{ fontWeight: 400 }}>{name}</span></TableHeader>)}
          </TableRow>
        </TableHead>
        <TableBody>
          {lanes.rules.map((rule) => {
            const clash = lanes.links.some(({ from, to, kind }) => kind === "Sources disagree" && [from, to].includes(rule.id));
            return (
              <TableRow key={rule.id} isSelected={pressed === rule.id} onClick={() => press(rule.id)}>
                <TableCell>
                  <button type="button" aria-pressed={pressed === rule.id} style={{ all: "unset", cursor: "pointer", color: pressed === rule.id ? "var(--canon-color-text)" : "var(--cds-link-primary)", fontWeight: pressed === rule.id ? 600 : 400 }}>{rule.name}</button>
                  {clash && <span data-count style={{ display: "flex", gap: "0.25rem", alignItems: "center", marginBlockStart: "0.25rem" }}><WarningAlt /> Sources disagree</span>}
                </TableCell>
                {lanes.sources.map(({ id }) => <TableCell key={id}>{linked(rule.id, id) && quoted}</TableCell>)}
                {lanes.related.map(({ id }, i) => <TableCell key={id} style={i ? {} : line}>{linked(rule.id, id) && canon}</TableCell>)}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function Sketch({ way, tenant, policy, press }: Args) {
  const kb = useRef(fixtureClient(tenant, "ok")).current;
  const root = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const [rules, setRules] = useState<WikiRule[]>([]);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [pressed, setPressed] = useState<string | null>(null);
  useEffect(() => void kb.wiki().then((reply) => reply.ok && setRules(reply.data)), [kb]);
  const lanes = rules.length ? lanesOf(rules, policy) : null;

  // The new board goes inside the real one, whose own pages and lines are hidden and still work.
  useEffect(() => {
    if (!rules.length) return;
    const find = setInterval(() => {
      const real = root.current?.querySelector<HTMLElement>("[data-page]")?.closest("section")?.parentElement;
      if (!real) return;
      clearInterval(find);
      if (way === "today") return setHost(real);
      real.dataset.realBoard = "";
      if (way === "marks") {
        root.current!.querySelector<HTMLElement>(`.${styles.legend}`)!.style.display = "none";
        const updated = root.current!.querySelector("header p:not(.cds--visually-hidden)");
        for (const text of updated?.childNodes ?? []) if (text.nodeValue?.includes("Press a page")) text.nodeValue = ".";
      }
      setHost(real);
    }, 50);
    return () => clearInterval(find);
  }, [rules, way]);

  const follow = (id: string) => {
    root.current!.querySelector<HTMLElement>(`[data-page="${CSS.escape(id)}"]`)?.click();
    setPressed((was) => (was === id ? null : id));
  };
  useEffect(() => {
    if (!host || !press || !lanes || pressed) return;
    follow([...lanes.pages.values()].find(({ name }) => name === press)!.id);
  }, [host]);
  const rule = rules.find(({ id }) => id === pressed);
  useLayoutEffect(() => {
    if (words.current) root.current!.style.setProperty("--under-words", `${words.current.getBoundingClientRect().bottom + 16}px`);
  }, [rule]);

  return (
    <KbClientProvider client={kb}>
      <AskKeepProvider company={tenant}>
        <style>{LOOK}</style>
        <div ref={root} style={{ display: "contents" }}>
          <div className="lines-sketch" style={{ display: "contents" }}>
            <AppShell tenants={COMPANIES} tenant={tenant}>
              <GraphPage company={fixtures(tenant).tenant} policy={policy} />
            </AppShell>
            <aside data-column>
              {rule ? (
                <div ref={words} style={{ display: "flex", flexDirection: "column", gap: "var(--canon-space-inline)" }}>
                  <h2 className={answer.title}>{rule.title}</h2>
                  <figure className={answer.quote} style={{ margin: 0 }}>
                    <div className={answer.partHead}><span className={answer.label}>Quoted from source</span></div>
                    <blockquote className={answer.quoteText} style={{ margin: 0 }}>{rule.quote}</blockquote>
                  </figure>
                  <CarbonLink href={clauseHref(tenant, rule.id)}>Open this rule</CarbonLink>
                </div>
              ) : (
                !pressed && <p className={answer.asOf}>{way === "marks" ? "Press a rule to read its exact words and see its links." : "Press a page to see its links, or a rule to read its exact words."}</p>
              )}
            </aside>
          </div>
        </div>
        {host && lanes && way !== "today" && createPortal(way === "marks" ? <Marks lanes={lanes} pressed={pressed} press={follow} /> : <Board lanes={lanes} way={way} pressed={pressed} press={follow} />, host)}
        {host && <span data-ready hidden />}
      </AskKeepProvider>
    </KbClientProvider>
  );
}

const HALDEN = "halden-goods";
const meta: Meta<Args> = {
  title: "Sketches/Graph view lines",
  parameters: { layout: "fullscreen", nextjs: { appDirectory: true, navigation: { pathname: `${sectionHref(HALDEN, "wiki")}/graph` } } },
  args: { tenant: HALDEN, policy: "Returns" },
  argTypes: { press: { control: "text" }, policy: { control: "text" }, tenant: { control: "text" } },
  render: (args) => <Sketch key={JSON.stringify(args)} {...args} />,
};
export default meta;
type Story = StoryObj<Args>;

/** What ships today, with the column. */
export const Today: Story = { args: { way: "today" } };
/** opt-1: no lines until a page is pressed, then only that page's. */
export const Opt1Quiet: Story = { args: { way: "quiet" } };
/** opt-2: one shared line per page, with a branch to each rule. */
export const Opt2SharedLines: Story = { args: { way: "trunks" } };
/** opt-3: rules with the same links stand in one group, and the group has the line. */
export const Opt3Groups: Story = { args: { way: "groups" } };
/** opt-4: no lines at all, a table with a mark where a rule links. */
export const Opt4Table: Story = { args: { way: "table" } };
/** opt-4 after the pick: explicit icons, a legend, and headings that say what each column is. */
export const Opt4Marks: Story = { args: { way: "marks" } };
