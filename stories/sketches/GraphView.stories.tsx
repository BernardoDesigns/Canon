/**
 * Sketch round: the Graph view, how Canon's pages connect (docs/sketches/graph-view/sketch.md).
 * Drawn from today's links in Halden's wiki, each tagged "Backed by a quote" (EXTRACTED) or "Canon's link" (INFERRED).
 * Nothing here works beyond pressing a node or a row. Sketches only: this goes when S3 is built.
 */
import { ContainedList, ContainedListItem, ContentSwitcher, InlineNotification, Link, SelectableTag, Switch, Tag } from "@carbon/react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { ClausePage } from "../../components/clause/ClausePage.tsx";
import { clauseHref } from "../../components/clause/clause.ts";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { sectionHref } from "../../components/shell/sections.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { IndexPage } from "../../lib/kb/types.ts";

const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);
const HALDEN = "halden-goods";
const TOPIC = "halden-goods/topics/refunds";
const RULE = "halden-goods/clauses/returns-window@v2";

type Basis = "quote" | "canon";
type Kind = "part of" | "replaces" | "quoted from" | "disagrees with" | "ties together" | "mentions";
type Edge = { from: string; to: string; kind: Kind; basis: Basis };

const KIND_LABEL: Record<Kind, string> = {
  "part of": "Part of",
  replaces: "Replaces",
  "quoted from": "Quoted from",
  "disagrees with": "Disagrees with",
  "ties together": "Tied together by Canon",
  mentions: "Mentioned in the plain words",
};

/** Today's links, typed from where they come from: frontmatter and quotes are backed, a topic's list and plain-word links are Canon's. */
function graph(tenant: string) {
  const pages = fixtures(tenant).index.pages.filter((p) => p.status !== "superseded" || p.type === "clause");
  const byId = new Map(pages.map((p) => [p.id, p]));
  const sourceOf = (raw: string) => pages.find((p) => p.type === "source" && p.sources.includes(raw.split("#")[0]!));
  const edges: Edge[] = [];
  const add = (e: Edge) => {
    if (!byId.has(e.from) || !byId.has(e.to) || e.from === e.to) return;
    if (edges.some((x) => x.from === e.from && x.to === e.to)) return;
    edges.push(e);
  };
  for (const c of pages.filter((p) => p.type === "clause")) {
    if (c.policy) add({ from: c.id, to: c.policy, kind: "part of", basis: "quote" });
    if (c.supersedes) add({ from: c.id, to: c.supersedes, kind: "replaces", basis: "quote" });
    for (const raw of c.sources) {
      const s = sourceOf(raw);
      if (s) add({ from: c.id, to: s.id, kind: "quoted from", basis: "quote" });
    }
  }
  for (const k of pages.filter((p) => p.type === "conflict")) {
    for (const l of k.links.filter((l) => byId.get(l)?.type === "clause")) add({ from: k.id, to: l, kind: "disagrees with", basis: "quote" });
  }
  for (const t of pages.filter((p) => p.type === "topic")) {
    for (const l of t.links) add({ from: t.id, to: l, kind: "ties together", basis: "canon" });
  }
  for (const c of pages.filter((p) => p.type === "clause")) {
    for (const [, l] of (c.summary ?? "").matchAll(/\[\[([^\]]+)\]\]/g)) add({ from: c.id, to: l!, kind: "mentions", basis: "canon" });
  }
  const around = (id: string) => edges.filter((e) => e.from === id || e.to === id);
  const other = (e: Edge, id: string) => byId.get(e.from === id ? e.to : e.from)!;
  return { pages, byId, edges, around, other };
}
type Graph = ReturnType<typeof graph>;

const TYPE_LABEL: Record<string, string> = { clause: "Rule", policy: "Policy", source: "Source", topic: "Topic", conflict: "Conflict" };
const TYPE_FILL: Record<string, string> = {
  clause: "var(--cds-icon-secondary)",
  policy: "var(--cds-interactive)",
  source: "var(--cds-support-success)",
  topic: "var(--cds-support-info)",
  conflict: "var(--cds-support-warning)",
};
const title = (p: IndexPage) => (p.type === "clause" && p.version ? (p.effective_to ? `${p.title}, version ${p.version}, replaced` : p.version > 1 ? `${p.title}, version ${p.version}` : p.title) : p.title);
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

function Basis({ basis }: { basis: Basis }) {
  return basis === "quote" ? (
    <Tag size="sm" type="outline">Backed by a quote</Tag>
  ) : (
    <Tag size="sm" type="warm-gray">Canon's link</Tag>
  );
}

function Legend() {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--cds-spacing-05)", font: "var(--cds-label-01-font, 12px/16px 'IBM Plex Sans')", color: "var(--cds-text-secondary)" }}>
      <span><svg width="28" height="8" aria-hidden><line x1="0" y1="4" x2="28" y2="4" stroke="var(--cds-border-strong-01)" strokeWidth="2" /></svg> Backed by a quote</span>
      <span><svg width="28" height="8" aria-hidden><line x1="0" y1="4" x2="28" y2="4" stroke="var(--cds-support-caution-major, #ff832b)" strokeWidth="2" strokeDasharray="4 3" /></svg> Canon's link</span>
      {Object.entries(TYPE_LABEL).map(([t, l]) => (
        <span key={t}><svg width="10" height="10" aria-hidden><circle cx="5" cy="5" r="5" fill={TYPE_FILL[t]} /></svg> {l}</span>
      ))}
    </div>
  );
}

const line = (b: Basis, strong = false) => ({
  stroke: b === "quote" ? "var(--cds-border-strong-01)" : "var(--cds-support-caution-major, #ff832b)",
  strokeWidth: strong ? 2 : 1,
  strokeDasharray: b === "canon" ? "4 3" : undefined,
});

/** A neighbourhood drawn round one page: it in the middle, every page it links with on a ring. */
function Ring({ g, at, size, onPick }: { g: Graph; at: string; size: number; onPick: (id: string) => void }) {
  const near = g.around(at);
  const c = size / 2;
  const r = size / 2 - 70;
  const spots = near.map((e, i) => {
    const a = (i / near.length) * Math.PI * 2 - Math.PI / 2;
    return { e, p: g.other(e, at), x: c + r * Math.cos(a), y: c + r * Math.sin(a) };
  });
  const me = g.byId.get(at)!;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width="100%" style={{ maxInlineSize: size, display: "block" }} role="img" aria-label={`${title(me)} and the ${near.length} pages it links with`}>
      {spots.map(({ e, x, y }) => <line key={`${e.from}${e.to}`} x1={c} y1={c} x2={x} y2={y} {...line(e.basis, true)} />)}
      {spots.map(({ p, x, y }) => (
        <g key={p.id} onClick={() => onPick(p.id)} style={{ cursor: "pointer" }}>
          <circle cx={x} cy={y} r={9} fill={TYPE_FILL[p.type]} />
          {size >= 400 && <text x={x} y={y + 24} textAnchor="middle" fontSize="12" fill="var(--cds-text-primary)">{cut(title(p), 22)}</text>}
        </g>
      ))}
      <circle cx={c} cy={c} r={16} fill={TYPE_FILL[me.type]} stroke="var(--cds-focus)" strokeWidth={3} />
      <text x={c} y={c + 34} textAnchor="middle" fontSize="14" fontWeight="600" fill="var(--cds-text-primary)">{cut(title(me), 30)}</text>
    </svg>
  );
}

/** Every link of one page, as rows: the words say what the line can't. */
function LinkList({ g, at, onPick, group }: { g: Graph; at: string; onPick?: (id: string) => void; group?: boolean }) {
  const near = g.around(at);
  const row = (e: Edge) => {
    const p = g.other(e, at);
    return (
      <ContainedListItem key={`${e.from}${e.to}`} onClick={onPick ? () => onPick(p.id) : undefined}>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--cds-spacing-02)" }}>
          <span style={{ color: "var(--cds-text-secondary)", fontSize: 12 }}>{KIND_LABEL[e.kind]} · {TYPE_LABEL[p.type]}</span>
          <span>{title(p)}</span>
          {!group && <span><Basis basis={e.basis} /></span>}
        </div>
      </ContainedListItem>
    );
  };
  if (!group) return <ContainedList label={`${near.length} links`} kind="on-page">{near.map(row)}</ContainedList>;
  const backed = near.filter((e) => e.basis === "quote");
  const canon = near.filter((e) => e.basis === "canon");
  return (
    <>
      <ContainedList label={`Backed by a quote (${backed.length})`} kind="on-page">{backed.map(row)}</ContainedList>
      <ContainedList label={`Canon's links (${canon.length})`} kind="on-page">
        {canon.length ? canon.map(row) : <ContainedListItem>None. Every link here comes from a source.</ContainedListItem>}
      </ContainedList>
    </>
  );
}

function Head({ g, children }: { g: Graph; children?: React.ReactNode }) {
  const counts = { rules: g.pages.filter((p) => p.type === "clause" && !p.effective_to).length, links: g.edges.length, canon: g.edges.filter((e) => e.basis === "canon").length };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--cds-spacing-05)", marginBlockEnd: "var(--cds-spacing-06)" }}>
      <h1 className="cds--type-heading-05" style={{ font: "var(--cds-heading-05-font, 300 2rem/2.5rem 'IBM Plex Sans')" }}>Wiki</h1>
      <p style={{ color: "var(--cds-text-secondary)" }}>{counts.links} links between Halden Goods' pages. {counts.canon} are Canon's own; the rest are backed by a quote.</p>
      {children}
    </div>
  );
}

/** opt-1: the whole company as one map, a view of the Wiki beside the list. */
function WholeMap({ g, focus, phone, onPick }: { g: Graph; focus?: string; phone: boolean; onPick: (id: string) => void }) {
  const [shown, setShown] = useState<Record<string, boolean>>({ clause: true, policy: true, source: false, topic: true, conflict: true });
  const switcher = (
    <ContentSwitcher selectedIndex={1} size="md" onChange={() => {}} style={{ inlineSize: "16rem" }}>
      <Switch name="list" text="List" />
      <Switch name="map" text="Map" />
    </ContentSwitcher>
  );
  if (phone) {
    return (
      <>
        <Head g={g}>{switcher}</Head>
        <InlineNotification kind="info" lowContrast hideCloseButton title="The map needs a wider screen." subtitle="Here are the links of one page instead." />
        <div style={{ marginBlockStart: "var(--cds-spacing-05)" }}>
          <h2 style={{ fontSize: 20, marginBlockEnd: "var(--cds-spacing-03)" }}>{title(g.byId.get(focus ?? TOPIC)!)}</h2>
          <LinkList g={g} at={focus ?? TOPIC} onPick={onPick} />
        </div>
      </>
    );
  }
  const policies = g.pages.filter((p) => p.type === "policy" && g.edges.some((e) => e.to === p.id && shown.clause));
  const W = 900;
  const H = 620;
  const pos = new globalThis.Map<string, { x: number; y: number }>();
  policies.forEach((p, i) => {
    const a = (i / policies.length) * Math.PI * 2 - Math.PI / 2;
    const px = W / 2 + 290 * Math.cos(a);
    const py = H / 2 + 220 * Math.sin(a);
    pos.set(p.id, { x: px, y: py });
    const rules = g.pages.filter((c) => c.type === "clause" && c.policy === p.id && !c.effective_to);
    rules.forEach((c, j) => {
      const b = (j / rules.length) * Math.PI * 2;
      pos.set(c.id, { x: px + 52 * Math.cos(b), y: py + 52 * Math.sin(b) });
    });
  });
  g.pages.filter((p) => p.type === "clause" && p.effective_to).forEach((c) => {
    const next = g.edges.find((e) => e.to === c.id && e.kind === "replaces");
    const at = next && pos.get(next.from);
    if (at) pos.set(c.id, { x: at.x + 24, y: at.y + 24 });
  });
  pos.set(TOPIC, { x: W / 2 - 40, y: H / 2 });
  pos.set("halden-goods/conflicts/refund-timing", { x: W / 2 + 60, y: H / 2 + 20 });
  const visible = (id: string) => {
    const p = g.byId.get(id);
    return p && shown[p.type] && pos.has(id);
  };
  const lit = focus ? new Set([focus, ...g.around(focus).map((e) => g.other(e, focus).id)]) : null;
  return (
    <>
      <Head g={g}>{switcher}</Head>
      <div style={{ display: "flex", gap: "var(--cds-spacing-03)", alignItems: "center", flexWrap: "wrap", marginBlockEnd: "var(--cds-spacing-04)" }}>
        <span style={{ color: "var(--cds-text-secondary)", fontSize: 14 }}>Show</span>
        {Object.entries(TYPE_LABEL).map(([t, l]) => (
          <SelectableTag key={t} id={`show-${t}`} text={l === "Policy" ? "Policies" : `${l}s`} selected={shown[t]} onChange={(on: boolean) => setShown({ ...shown, [t]: on })} />
        ))}
      </div>
      <Legend />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", maxInlineSize: W, background: "var(--cds-layer-01)", marginBlockStart: "var(--cds-spacing-04)" }} role="img" aria-label="Map of Halden Goods' pages and their links">
        {g.edges.filter((e) => visible(e.from) && visible(e.to)).map((e) => {
          const a = pos.get(e.from)!;
          const b = pos.get(e.to)!;
          const on = !lit || (lit.has(e.from) && lit.has(e.to) && (e.from === focus || e.to === focus));
          return <line key={`${e.from}${e.to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} {...line(e.basis, on && !!lit)} opacity={on ? 1 : 0.15} />;
        })}
        {[...pos.entries()].filter(([id]) => visible(id)).map(([id, { x, y }]) => {
          const p = g.byId.get(id)!;
          const on = !lit || lit.has(id);
          const big = p.type !== "clause";
          return (
            <g key={id} onClick={() => onPick(id)} style={{ cursor: "pointer" }} opacity={on ? 1 : 0.2}>
              <circle cx={x} cy={y} r={id === focus ? 12 : big ? 9 : 5} fill={TYPE_FILL[p.type]} stroke={id === focus ? "var(--cds-focus)" : undefined} strokeWidth={3} />
              {(big || (lit && on)) && <text x={x} y={y - 14} textAnchor="middle" fontSize="12" fill="var(--cds-text-primary)">{cut(title(p), 26)}</text>}
            </g>
          );
        })}
      </svg>
      {focus && (
        <div style={{ marginBlockStart: "var(--cds-spacing-05)", maxInlineSize: "40rem" }}>
          <h2 style={{ fontSize: 20, marginBlockEnd: "var(--cds-spacing-03)" }}>{title(g.byId.get(focus)!)}</h2>
          <LinkList g={g} at={focus} onPick={onPick} />
        </div>
      )}
    </>
  );
}

/** opt-2: one page at a time, its neighbours on a ring, the links listed beside with what each is. */
function Neighbourhood({ g, focus, phone, onPick }: { g: Graph; focus?: string; phone: boolean; onPick: (id: string) => void }) {
  const at = focus ?? TOPIC;
  const me = g.byId.get(at)!;
  return (
    <>
      <Head g={g}>
        <p style={{ color: "var(--cds-text-secondary)" }}>
          Showing the links of <strong style={{ color: "var(--cds-text-primary)" }}>{title(me)}</strong> ({TYPE_LABEL[me.type]}). Press any page to move to it.
        </p>
      </Head>
      <Legend />
      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--cds-spacing-07)", marginBlockStart: "var(--cds-spacing-05)" }}>
        <div style={{ flex: "1 1 20rem", maxInlineSize: 560 }}>
          <Ring g={g} at={at} size={phone ? 320 : 560} onPick={onPick} />
        </div>
        <div style={{ flex: "1 1 18rem" }}>
          <LinkList g={g} at={at} onPick={onPick} />
        </div>
      </div>
    </>
  );
}

/** opt-3: no picture. The rule's own page lists what it links with, backed links first, Canon's links after. */
function OnRulePage({ g, focus }: { g: Graph; focus?: string }) {
  const at = focus ?? RULE;
  const company = fixtures(HALDEN).tenant;
  return (
    <>
      <ClausePage company={company} name={at.split("/clauses/")[1]!} />
      <section style={{ marginBlockStart: "var(--cds-spacing-09)", maxInlineSize: "40rem" }}>
        <h2 style={{ fontSize: 20, marginBlockEnd: "var(--cds-spacing-03)" }}>Connections</h2>
        <p style={{ color: "var(--cds-text-secondary)", marginBlockEnd: "var(--cds-spacing-05)" }}>What this rule links with, and why.</p>
        <LinkList g={g} at={at} group />
      </section>
    </>
  );
}

/** opt-4: lanes, from the sources to the rules to what Canon built on them, for one topic's pages. */
function Lanes({ g, focus, phone, onPick }: { g: Graph; focus?: string; phone: boolean; onPick: (id: string) => void }) {
  const top = TOPIC;
  const rules = g.around(top).map((e) => g.other(e, top)).filter((p) => p.type === "clause");
  const ruleIds = new Set(rules.map((r) => r.id));
  const sourceEdges = g.edges.filter((e) => e.kind === "quoted from" && ruleIds.has(e.from));
  const sources = [...new Set(sourceEdges.map((e) => e.to))].map((id) => g.byId.get(id)!);
  const policyEdges = g.edges.filter((e) => e.kind === "part of" && ruleIds.has(e.from));
  const policies = [...new Set(policyEdges.map((e) => e.to))].map((id) => g.byId.get(id)!);
  const built = [g.byId.get(top)!, g.byId.get("halden-goods/conflicts/refund-timing")!];
  const lanes: [string, IndexPage[]][] = [["Sources", sources], ["Rules", rules], ["Policies", policies], ["What Canon built", built]];
  const lit = focus ? new Set([focus, ...g.around(focus).map((e) => g.other(e, focus).id)]) : null;
  if (phone) {
    const chains = rules.map((r) => ({
      r,
      s: sourceEdges.filter((e) => e.from === r.id).map((e) => g.byId.get(e.to)!),
      p: policyEdges.filter((e) => e.from === r.id).map((e) => g.byId.get(e.to)!),
    }));
    return (
      <>
        <Head g={g}><p style={{ color: "var(--cds-text-secondary)" }}>How <strong style={{ color: "var(--cds-text-primary)" }}>Getting money back</strong> is built, from the sources up.</p></Head>
        <Legend />
        <ContainedList label="Source → rule → policy" kind="on-page">
          {chains.map(({ r, s, p }) => (
            <ContainedListItem key={r.id} onClick={() => onPick(r.id)}>
              <span style={{ color: "var(--cds-text-secondary)", fontSize: 12 }}>{s.map((x) => x.title).join(", ")} →</span>
              <div>{title(r)}</div>
              <span style={{ color: "var(--cds-text-secondary)", fontSize: 12 }}>→ {p.map((x) => x.title).join(", ")} · tied to the topic by Canon</span>
            </ContainedListItem>
          ))}
        </ContainedList>
      </>
    );
  }
  const W = 960;
  const colW = W / lanes.length;
  const rowH = 56;
  const H = Math.max(...lanes.map(([, ps]) => ps.length)) * rowH + 60;
  const pos = new globalThis.Map<string, { x: number; y: number }>();
  lanes.forEach(([, ps], i) => ps.forEach((p, j) => pos.set(p.id, { x: i * colW + 16, y: 60 + j * rowH + ((H - 60 - ps.length * rowH) / 2) })));
  const shownEdges = g.edges.filter((e) => pos.has(e.from) && pos.has(e.to) && !(e.kind === "mentions"));
  return (
    <>
      <Head g={g}><p style={{ color: "var(--cds-text-secondary)" }}>How <strong style={{ color: "var(--cds-text-primary)" }}>Getting money back</strong> is built, from the sources up. Press a page to follow its links.</p></Head>
      <Legend />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", maxInlineSize: W, marginBlockStart: "var(--cds-spacing-04)" }} role="img" aria-label="Lanes from sources to rules to policies to what Canon built">
        {lanes.map(([name], i) => <text key={name} x={i * colW + 16} y={24} fontSize="12" fill="var(--cds-text-secondary)">{name.toUpperCase()}</text>)}
        {shownEdges.map((e) => {
          const [a, b] = [pos.get(e.from)!, pos.get(e.to)!].sort((m, n) => m.x - n.x) as [{ x: number; y: number }, { x: number; y: number }];
          const x1 = a.x + colW - 40;
          const on = !lit || (lit.has(e.from) && lit.has(e.to) && (e.from === focus || e.to === focus));
          return <path key={`${e.from}${e.to}`} d={`M${x1},${a.y} C${x1 + 40},${a.y} ${b.x - 40},${b.y} ${b.x},${b.y}`} fill="none" {...line(e.basis, on && !!lit)} opacity={on ? 1 : 0.15} />;
        })}
        {[...pos.entries()].map(([id, { x, y }]) => {
          const p = g.byId.get(id)!;
          const on = !lit || lit.has(id);
          return (
            <g key={id} onClick={() => onPick(id)} style={{ cursor: "pointer" }} opacity={on ? 1 : 0.25}>
              <circle cx={x} cy={y} r={id === focus ? 8 : 6} fill={TYPE_FILL[p.type]} stroke={id === focus ? "var(--cds-focus)" : undefined} strokeWidth={3} />
              <text x={x + 14} y={y + 4} fontSize="12" fill="var(--cds-text-primary)" fontWeight={id === focus ? 600 : 400}>{cut(title(p), 30)}</text>
            </g>
          );
        })}
      </svg>
    </>
  );
}

type Option = 1 | 2 | 3 | 4;
type Args = { option: Option; phone: boolean; focus?: string };

function GraphSketch({ option, phone, focus: start }: Args) {
  const [focus, setFocus] = useState(start);
  const g = graph(HALDEN);
  const company = fixtures(HALDEN).tenant;
  const [kb] = useState(() => fixtureClient(HALDEN, "ok"));
  const body =
    option === 1 ? <WholeMap g={g} focus={focus} phone={phone} onPick={setFocus} />
    : option === 2 ? <Neighbourhood g={g} focus={focus} phone={phone} onPick={setFocus} />
    : option === 3 ? <OnRulePage g={g} focus={focus} />
    : <Lanes g={g} focus={focus} phone={phone} onPick={setFocus} />;
  return (
    <KbClientProvider client={kb}>
      <AskKeepProvider company={HALDEN}>
        <AppShell tenants={COMPANIES} tenant={company.id}>{body}</AppShell>
      </AskKeepProvider>
    </KbClientProvider>
  );
}

const meta: Meta<Args> = {
  title: "Sketches/Graph view",
  parameters: { layout: "fullscreen", nextjs: { appDirectory: true, navigation: { pathname: sectionHref(HALDEN, "wiki") } } },
  args: { option: 1, phone: false },
  render: (args) => <GraphSketch {...args} />,
};
export default meta;
type Story = StoryObj<Args>;

export const Opt1Map: Story = { args: { option: 1 } };
export const Opt1MapFocused: Story = { args: { option: 1, focus: RULE } };
export const Opt1MapPhone: Story = { args: { option: 1, phone: true } };
export const Opt2Neighbourhood: Story = { args: { option: 2 } };
export const Opt2NeighbourhoodFocused: Story = { args: { option: 2, focus: RULE } };
export const Opt2NeighbourhoodPhone: Story = { args: { option: 2, phone: true } };
export const Opt3OnRulePage: Story = { args: { option: 3 }, parameters: { nextjs: { appDirectory: true, navigation: { pathname: clauseHref(HALDEN, RULE) } } } };
export const Opt3OnRulePageTopic: Story = { args: { option: 3, focus: "halden-goods/clauses/returns-window-transition@v1" }, parameters: { nextjs: { appDirectory: true, navigation: { pathname: clauseHref(HALDEN, RULE) } } } };
export const Opt3OnRulePagePhone: Story = { args: { option: 3, phone: true }, parameters: { nextjs: { appDirectory: true, navigation: { pathname: clauseHref(HALDEN, RULE) } } } };
export const Opt4Lanes: Story = { args: { option: 4 } };
export const Opt4LanesFocused: Story = { args: { option: 4, focus: RULE } };
export const Opt4LanesPhone: Story = { args: { option: 4, phone: true } };
// Link is imported for the real component list on the sheet; the rows' titles become links in the build.
void Link;
