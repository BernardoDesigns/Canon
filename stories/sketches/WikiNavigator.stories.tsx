/**
 * Sketch round: the Wiki page, browsing and searching what Canon knows (docs/sketches/wiki-navigator/sketch.md).
 * Nothing here works beyond typing into the search box. Sketches only: this goes when S2 is built.
 */
import {
  ContainedList,
  ContainedListItem,
  Dropdown,
  Link,
  Search,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  TableToolbar,
  TableToolbarContent,
  TableToolbarSearch,
  Tag,
} from "@carbon/react";
import { ChevronRight } from "@carbon/icons-react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { longDate } from "../../components/answer/answer.ts";
import answerStyles from "../../components/answer/answer.module.scss";
import { clauseHref } from "../../components/clause/clause.ts";
import clauseStyles from "../../components/clause/clause.module.scss";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { sectionHref } from "../../components/shell/sections.ts";
import { FIXTURE_TENANTS, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { IndexPage } from "../../lib/kb/types.ts";

const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);

type Option = 1 | 2 | 3 | 4;
type Args = { option: Option; tenant: string; query: string; policy?: string };

const plain = (pages: IndexPage[], text = "") => text.replace(/\[\[([^\]]+)\]\]/g, (_, id: string) => pages.find((x) => x.id === id)?.title ?? id);
const firstSentence = (text: string) => text.split(/(?<=\.)\s/)[0] ?? text;

function wiki(tenant: string) {
  const pages = fixtures(tenant).index.pages;
  const clauses = pages.filter((p) => p.type === "clause");
  const inForce = clauses.filter((c) => !c.effective_to);
  // A policy with no rules in force (Halden's brand voice guide) has nothing to open, so it is left out.
  const policies = pages
    .filter((p) => p.type === "policy")
    .map((p) => ({ ...p, clauses: inForce.filter((c) => c.policy === p.id) }))
    .filter((p) => p.clauses.length);
  const conflicts = pages.filter((p) => p.type === "conflict");
  const conflictOf = (c: IndexPage) => conflicts.find((x) => x.links.includes(c.id));
  const olderOf = (c: IndexPage) => clauses.filter((o) => o.id !== c.id && o.id.split("@")[0] === c.id.split("@")[0]);
  const policyOf = (c: IndexPage) => pages.find((p) => p.id === c.policy)?.title ?? "";
  return { pages, clauses, inForce, policies, conflicts, conflictOf, olderOf, policyOf };
}
type Wiki = ReturnType<typeof wiki>;

/** Where the query is found: in the title, the plain words or the quote, in that order. */
function match(w: Wiki, c: IndexPage, q: string): { field: "title" | "plain" | "quote"; text: string } | null {
  const needle = q.trim().toLowerCase();
  if (!needle) return null;
  if (c.title.toLowerCase().includes(needle)) return { field: "title", text: firstSentence(plain(w.pages, c.summary)) };
  const summary = plain(w.pages, c.summary);
  if (summary.toLowerCase().includes(needle)) return { field: "plain", text: summary };
  if (c.quote?.toLowerCase().includes(needle)) return { field: "quote", text: c.quote };
  return null;
}

/** The text around the first match, with the match marked. */
function Snippet({ text, q }: { text: string; q: string }) {
  const at = q ? text.toLowerCase().indexOf(q.trim().toLowerCase()) : -1;
  if (at < 0) return <>{text}</>;
  const start = Math.max(0, text.lastIndexOf(" ", Math.max(0, at - 60)));
  const end = at + q.trim().length;
  // One span, so a link's flex layout keeps the space after the mark.
  return (
    <span>
      {start > 0 && "… "}
      {text.slice(start, at).trimStart()}
      <mark className={clauseStyles.mark}>{text.slice(at, end)}</mark>
      {text.slice(end, end + 120)}
      {end + 120 < text.length && " …"}
    </span>
  );
}

function Title({ w, tenant, count }: { w: Wiki; tenant: string; count?: boolean }) {
  const name = fixtures(tenant).tenant.name;
  return (
    <header className={clauseStyles.head}>
      <h1 className={clauseStyles.title}>Wiki</h1>
      {count !== false && (
        <p className={answerStyles.asOf}>
          What Canon knows about {name}: {w.policies.length} policies, {w.inForce.length} rules in force.
        </p>
      )}
    </header>
  );
}

function SearchBox({ query, setQuery, size = "lg" }: { query: string; setQuery: (q: string) => void; size?: "lg" | "md" }) {
  return (
    <Search
      size={size}
      labelText="Search the wiki"
      placeholder="Search the rules, like refund or warranty"
      value={query}
      onChange={(e) => setQuery((e.target as HTMLInputElement).value)}
      closeButtonLabelText="Clear search"
    />
  );
}

function Flags({ w, c }: { w: Wiki; c: IndexPage }) {
  const conflict = w.conflictOf(c);
  const older = w.olderOf(c);
  return (
    <>
      {conflict && <Tag type="warm-gray" size="sm">Sources disagree</Tag>}
      {older.length > 0 && <Tag type="outline" size="sm">Changed {longDate(c.effective_from!)}</Tag>}
    </>
  );
}

/** One clause as a row: its name, its flags, and a line under it. */
function Row({ w, tenant, c, q, policy }: { w: Wiki; tenant: string; c: IndexPage; q: string; policy?: boolean }) {
  const m = match(w, c, q);
  return (
    <li style={{ display: "flex", flexDirection: "column", gap: "var(--cds-spacing-02)", paddingBlock: "var(--cds-spacing-04)", borderBlockEnd: "1px solid var(--canon-color-structural-border)" }}>
      <span style={{ display: "flex", flexWrap: "wrap", gap: "var(--cds-spacing-03)", alignItems: "center" }}>
        <Link href={clauseHref(tenant, c.id)}>{m?.field === "title" ? <Snippet text={c.title} q={q} /> : c.title}</Link>
        <Flags w={w} c={c} />
      </span>
      {policy && <span className={answerStyles.label}>{w.policyOf(c)}</span>}
      <span className={answerStyles.asOf}>
        {m && m.field !== "title" ? (
          <>
            {m.field === "quote" ? "Quoted: " : ""}
            <Snippet text={m.text} q={q} />
          </>
        ) : (
          firstSentence(plain(w.pages, c.summary))
        )}
      </span>
    </li>
  );
}

const list = { listStyle: "none", margin: 0, padding: 0 } as const;

function Results({ w, tenant, q, policy }: { w: Wiki; tenant: string; q: string; policy?: boolean }) {
  const hits = w.inForce.filter((c) => match(w, c, q));
  if (!hits.length) return <NoResults q={q} />;
  return (
    <section aria-label="Results">
      <p className={answerStyles.label}>
        {hits.length} {hits.length === 1 ? "rule matches" : "rules match"} “{q}”
      </p>
      <ul style={list}>{hits.map((c) => <Row key={c.id} w={w} tenant={tenant} c={c} q={q} policy={policy} />)}</ul>
    </section>
  );
}

function NoResults({ q }: { q: string }) {
  return (
    <section aria-label="Results" style={{ display: "flex", flexDirection: "column", gap: "var(--cds-spacing-03)" }}>
      <p className={answerStyles.title}>No rule mentions “{q}”</p>
      <p className={answerStyles.asOf}>Search looks at each rule's name, its plain words and its quote. Try another word, or ask Canon the question instead.</p>
      <Link href="#">Ask “{q}”</Link>
    </section>
  );
}

/** opt-1: one page like a table of contents, each policy a section with its rules in force. */
function Contents({ w, tenant, query, setQuery }: { w: Wiki; tenant: string; query: string; setQuery: (q: string) => void }) {
  return (
    <div className={clauseStyles.page}>
      <Title w={w} tenant={tenant} />
      <SearchBox query={query} setQuery={setQuery} />
      {query.trim() ? (
        <Results w={w} tenant={tenant} q={query} policy />
      ) : (
        w.policies.map((p) => (
          <section key={p.id} aria-labelledby={p.id}>
            <h2 id={p.id} className={answerStyles.title}>
              {p.title} <span className={answerStyles.asOf}>{p.clauses.length}</span>
            </h2>
            <ul style={list}>{p.clauses.map((c) => <Row key={c.id} w={w} tenant={tenant} c={c} q="" />)}</ul>
          </section>
        ))
      )}
    </div>
  );
}

/** opt-2: policies on the left, the chosen policy's rules on the right. On a phone, the list first. */
function TwoPanes({ w, tenant, query, setQuery, policy }: { w: Wiki; tenant: string; query: string; setQuery: (q: string) => void; policy?: string }) {
  // On a phone the list comes first; from 42rem up the first policy is open beside it.
  const [open, setOpen] = useState(() => (window.matchMedia("(min-width: 42rem)").matches ? policy : undefined));
  const chosen = w.policies.find((p) => p.id === open);
  const hits = (p: Wiki["policies"][number]) => (query.trim() ? p.clauses.filter((c) => match(w, c, query)).length : p.clauses.length);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--canon-space-block)", color: "var(--canon-color-text)" }}>
      <Title w={w} tenant={tenant} />
      <div style={{ maxInlineSize: "40rem" }}><SearchBox query={query} setQuery={setQuery} /></div>
      <div className="sk-panes">
        <nav aria-label="Policies" className="sk-left" data-hidden={chosen ? "phone" : undefined}>
          {query.trim() && !w.policies.some((p) => hits(p)) && <div className="sk-phone-only"><NoResults q={query} /></div>}
          <ContainedList label="Policies" kind="on-page" size="md">
            {w.policies.map((p) => (
              <ContainedListItem key={p.id} onClick={() => setOpen(p.id)} renderIcon={ChevronRight} aria-current={p.id === open || undefined} className={query.trim() && hits(p) ? "sk-hit" : undefined}>
                <span style={{ display: "flex", justifyContent: "space-between", gap: "var(--cds-spacing-04)", fontWeight: p.id === open ? 600 : undefined }}>
                  {p.title}
                  <span className={answerStyles.asOf}>{hits(p)}</span>
                </span>
              </ContainedListItem>
            ))}
          </ContainedList>
        </nav>
        <section className="sk-right" data-hidden={chosen ? undefined : "phone"} aria-label={chosen?.title ?? "Rules"}>
          {chosen ? (
            <>
              <Link href="#" className="sk-back" onClick={(e) => { e.preventDefault(); setOpen(undefined); }}>All policies</Link>
              <h2 className={answerStyles.title}>{chosen.title}</h2>
              {query.trim() && !chosen.clauses.some((c) => match(w, c, query)) ? (
                <NoResults q={query} />
              ) : (
                <ul style={list}>
                  {chosen.clauses.filter((c) => !query.trim() || match(w, c, query)).map((c) => <Row key={c.id} w={w} tenant={tenant} c={c} q={query} />)}
                </ul>
              )}
            </>
          ) : query.trim() ? (
            <Results w={w} tenant={tenant} q={query} policy />
          ) : (
            <p className={answerStyles.asOf}>Pick a policy to see its rules.</p>
          )}
        </section>
      </div>
    </div>
  );
}

/** opt-3: search first, with a short list of where to start. */
function SearchFirst({ w, tenant, query, setQuery }: { w: Wiki; tenant: string; query: string; setQuery: (q: string) => void }) {
  const changed = w.inForce.filter((c) => w.olderOf(c).length);
  const disputed = w.inForce.filter((c) => w.conflictOf(c));
  return (
    <div className={clauseStyles.page}>
      <Title w={w} tenant={tenant} />
      <SearchBox query={query} setQuery={setQuery} />
      {query.trim() ? (
        <Results w={w} tenant={tenant} q={query} policy />
      ) : (
        <>
          <section aria-labelledby="start">
            <h2 id="start" className={answerStyles.title}>Start here</h2>
            <ul style={list}>
              {disputed.map((c) => <Row key={c.id} w={w} tenant={tenant} c={c} q="" policy />)}
              {changed.map((c) => <Row key={c.id} w={w} tenant={tenant} c={c} q="" policy />)}
            </ul>
          </section>
          <section aria-labelledby="browse" style={{ display: "flex", flexDirection: "column", gap: "var(--cds-spacing-04)" }}>
            <h2 id="browse" className={answerStyles.title}>Or look through a policy</h2>
            <span style={{ display: "flex", flexWrap: "wrap", gap: "var(--cds-spacing-03)" }}>
              {w.policies.map((p) => (
                <Tag key={p.id} type="gray" size="md" onClick={() => setQuery(p.title)} as="button">
                  {p.title} · {p.clauses.length}
                </Tag>
              ))}
            </span>
          </section>
        </>
      )}
    </div>
  );
}

/** opt-4: every rule in one table, searched and filtered by policy. */
function Everything({ w, tenant, query, setQuery }: { w: Wiki; tenant: string; query: string; setQuery: (q: string) => void }) {
  const [policy, setPolicy] = useState("All policies");
  const rows = w.inForce.filter((c) => (!query.trim() || match(w, c, query)) && (policy === "All policies" || w.policyOf(c) === policy));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--canon-space-block)", color: "var(--canon-color-text)" }}>
      <Title w={w} tenant={tenant} />
      <TableContainer>
        <TableToolbar aria-label="Search and filter">
          <TableToolbarContent>
            <TableToolbarSearch persistent placeholder="Search the rules" value={query} onChange={(e) => setQuery(typeof e === "string" ? e : (e.target as HTMLInputElement).value)} />
            <Dropdown id="sk-policy" titleText="" hideLabel label="Policy" size="lg" type="inline" items={["All policies", ...w.policies.map((p) => p.title)]} selectedItem={policy} onChange={({ selectedItem }) => setPolicy(selectedItem as string)} />
          </TableToolbarContent>
        </TableToolbar>
        <Table size="lg" aria-label="Rules in force">
          <TableHead>
            <TableRow>
              <TableHeader isSortable>Rule</TableHeader>
              <TableHeader isSortable>Policy</TableHeader>
              <TableHeader isSortable>In force since</TableHeader>
              <TableHeader>Flags</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((c) => (
              <TableRow key={c.id}>
                <TableCell><Link href={clauseHref(tenant, c.id)}>{c.title}</Link></TableCell>
                <TableCell>{w.policyOf(c)}</TableCell>
                <TableCell>{longDate(c.effective_from!)}</TableCell>
                <TableCell><Flags w={w} c={c} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      {!rows.length && <NoResults q={query} />}
    </div>
  );
}

function Sketch({ option, tenant, query: start, policy }: Args) {
  const [query, setQuery] = useState(start);
  const w = wiki(tenant);
  const props = { w, tenant, query, setQuery };
  return (
    <AppShell tenants={COMPANIES} tenant={tenant}>
      <style>{`
        .sk-panes { display: grid; grid-template-columns: minmax(14rem, 18rem) minmax(0, 40rem); gap: var(--canon-space-section); align-items: start; }
        .sk-right { display: flex; flex-direction: column; gap: var(--canon-space-inline); }
        .sk-back { display: none; }
        .sk-phone-only { display: none; }
        @media (max-width: 41.98rem) {
          .sk-phone-only { display: block; margin-block-end: var(--canon-space-block); }
          /* Owner's call on opt-2: on a phone, a search marks the policies that have matches in the light blue of the marks. */
          .sk-hit { background: var(--cds-highlight); }
          .sk-panes { grid-template-columns: minmax(0, 1fr); }
          [data-hidden="phone"] { display: none; }
          .sk-back { display: inline-flex; }
        }
      `}</style>
      {option === 1 && <Contents {...props} />}
      {option === 2 && <TwoPanes {...props} policy={policy} />}
      {option === 3 && <SearchFirst {...props} />}
      {option === 4 && <Everything {...props} />}
    </AppShell>
  );
}

const meta: Meta<typeof Sketch> = { title: "Sketches/Wiki navigator", component: Sketch, parameters: { layout: "fullscreen" } };
export default meta;
type Story = StoryObj<typeof Sketch>;

const at = (option: Option, query = "", policy?: string, tenant = "halden-goods"): Story => ({
  args: { option, tenant, query, policy },
  argTypes: { option: { control: "select", options: [1, 2, 3, 4] }, tenant: { control: "select", options: FIXTURE_TENANTS } },
  parameters: { kb: { tenant }, nextjs: { appDirectory: true, navigation: { pathname: sectionHref(tenant, "wiki") } } },
});

export const Opt1Default = at(1);
export const Opt1Searching = at(1, "refund");
export const Opt1NoResults = at(1, "lamp");
export const Opt2Default = at(2, "", "halden-goods/policies/returns");
export const Opt2Searching = at(2, "refund");
export const Opt2NoResults = at(2, "lamp");
export const Opt3Default = at(3);
export const Opt3Searching = at(3, "refund");
export const Opt3NoResults = at(3, "lamp");
export const Opt4Default = at(4);
export const Opt4Searching = at(4, "refund");
export const Opt4NoResults = at(4, "lamp");
