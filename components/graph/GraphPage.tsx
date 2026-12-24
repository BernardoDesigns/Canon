"use client";
/**
 * The Graph view (docs/specs/s3c-graph-table.md): how one policy is built, as a table of its rules against the
 * documents they are quoted from and what Canon related them to. Pressing a rule shows its exact words and links.
 * Below 42rem the table doesn't fit, and one message stands in its place. Data comes only through the KbClient
 * provider, from the same list as the Wiki.
 */
import { ContainedList, ContainedListItem, Link as CarbonLink, Select, SelectItem, SkeletonPlaceholder, SkeletonText, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Tag } from "@carbon/react";
import { CheckmarkFilled, Link as LinkIcon, WarningAlt } from "@carbon/icons-react";
import { Laptop } from "@carbon/pictograms-react";
import { useRouter } from "next/navigation.js";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { WikiRule } from "../../lib/kb/types.ts";
import { longDate, quotedFrom } from "../answer/answer.ts";
import answer from "../answer/answer.module.scss";
import { useAnnouncement } from "../ask/RetryButton.tsx";
import { clauseHref, plainPress } from "../clause/clause.ts";
import { useAskKeep } from "../providers/AskKeepProvider.tsx";
import { EmptyState } from "../shell/EmptyState.tsx";
import { Link } from "../shell/link.ts";
import { backToWiki, SECTIONS } from "../shell/sections.ts";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { ListFailed, useRules, useWide } from "../wiki/WikiPage.tsx";
import { policiesOf } from "../wiki/wiki.ts";
import { countOfLinks, graphHref, graphOf, linksOf, wikiPolicyHref, type Graph } from "./graph.ts";
import styles from "./graph.module.scss";

const SECTION = SECTIONS.find((s) => s.id === "wiki")!;
const LOADING = "Loading the table";
const NOT_LOADED = "The table didn't load";

export function GraphPage({ company, policy }: { company: TenantOption; policy?: string }) {
  const { rules, failure, waiting, load, title } = useRules();
  const status = useAnnouncement(failure ? `${NOT_LOADED}. ${failure.why}` : rules ? "" : LOADING);
  if (rules?.length === 0) return <EmptyState section={SECTION} tenantName={company.name} note={`No rule is in force for ${company.name} today, so there is nothing to browse.`} />;

  return (
    <div className={`${styles.page} ${failure ? "" : styles.beside}`} data-shelf-room={failure ? undefined : "graph"}>
      <span role="status" className="cds--visually-hidden">{status}</span>
      {rules ? (
        <Built company={company} rules={rules} policy={policy} title={title} />
      ) : (
        <>
          {/* The way back and the room of every line above the table, so the title and the table stay put. */}
          <CarbonLink as={Link} className={styles.way} href={wikiPolicyHref(company.id, policy ?? "")}>Back to the Wiki</CarbonLink>
          <header className={styles.intro}>
            <h1 ref={title} tabIndex={-1} className={styles.title}>How it's built</h1>
            {!failure && <p className={`${answer.asOf} ${styles.unseen}`} aria-hidden>Last updated September 30, 2026.</p>}
          </header>
          {failure ? (
            <ListFailed company={company.id} back={graphHref(company.id, policy ?? "")} title={NOT_LOADED} failure={failure} waiting={waiting} onRetry={load} />
          ) : (
            <>
              <div className={styles.heldSwitch} aria-hidden />
              <div className={styles.unseen} aria-hidden><Legend withRelated /></div>
              <div aria-hidden data-loading className={styles.loading}>
                <SkeletonPlaceholder className={styles.heldTable} />
                <div className={styles.column}><SkeletonText paragraph lineCount={5} /></div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

function Built({ company, rules, policy, title }: { company: TenantOption; rules: WikiRule[]; policy?: string; title: React.RefObject<HTMLHeadingElement | null> }) {
  const router = useRouter();
  const wide = useWide();
  const policies = policiesOf(rules);
  const [chosen, setChosen] = useState(policy);
  const { name, rules: held } = policies.find((p) => p.name === chosen) ?? policies[0]!;
  const graph = graphOf(rules, name);
  const [pressed, setPressed] = useState<string | null>(null);
  const rule = held.find(({ id }) => id === pressed);
  const status = useAnnouncement(rule ? `${rule.title}, ${countOfLinks(linksOf(graph, rule.id).length)}. ${rule.quote}` : "");
  const keep = useAskKeep();
  useEffect(() => {
    if (wide) keep.policy = name;
  }, [keep, wide, name]);
  const updated = held.map((each) => each.effective_from).sort().at(-1)!;
  const back = <CarbonLink as={Link} className={styles.way} href={wikiPolicyHref(company.id, name)}>Back to the Wiki</CarbonLink>;

  // A shared link opened on a phone: the message and the way back, and nothing else of the page.
  if (!wide) {
    const larger = { ...SECTION, label: "View this from a larger screen", pictogram: Laptop, description: `Open it on a desktop or laptop to see how ${name} is built.` };
    return (
      <div>
        {back}
        <EmptyState section={larger} tenantName={company.name} note="" titleRef={title} />
      </div>
    );
  }

  return (
    <>
      {back}
      <header className={styles.intro}>
        <h1 ref={title} tabIndex={-1} className={styles.title}>How {name} is built</h1>
        <p className={answer.asOf}>Last updated {longDate(updated)}.</p>
      </header>
      <Select
        id="graph-policy"
        className={styles.switch}
        size="lg"
        labelText="Policy"
        value={name}
        onChange={(e) => {
          setChosen(e.target.value);
          setPressed(null);
          router.replace(graphHref(company.id, e.target.value), { scroll: false });
        }}
      >
        {policies.map((p) => <SelectItem key={p.name} value={p.name} text={p.name} />)}
      </Select>
      <Legend withRelated={graph.related.length > 0} />
      <span role="status" className="cds--visually-hidden">{status}</span>
      <RulesTable rules={held} graph={graph} pressed={pressed} press={(id) => setPressed((was) => (was === id ? null : id))} />
      <Column of={pressed}>
        {rule ? (
          <>
            <h2 className={answer.title}>{rule.title}</h2>
            <figure className={answer.quote}>
              <div className={answer.partHead}><span className={answer.label}>{quotedFrom(rule.sources[0]?.path)}</span></div>
              <blockquote className={answer.quoteText}>{rule.quote}</blockquote>
            </figure>
            <CarbonLink as={Link} className={styles.way} href={clauseHref(company.id, rule.id)} onClick={(e) => plainPress(e) && (keep.from = backToWiki(company.id))}>Open this rule</CarbonLink>
            <LinkList company={company.id} graph={graph} id={rule.id} />
          </>
        ) : (
          <p className={answer.asOf}>Press a rule to read its exact words and see its links.</p>
        )}
      </Column>
    </>
  );
}

const quoted = (label?: string) => <CheckmarkFilled className={styles.quoted} aria-label={label} />;
const related = (label?: string) => <LinkIcon className={styles.related} aria-label={label} />;

/** What each mark in the table means. With nothing related there is no mark for it to explain. */
function Legend({ withRelated }: { withRelated: boolean }) {
  return (
    <ul className={styles.legend}>
      <li>{quoted()} Quoted word for word from this source</li>
      {withRelated && <li>{related()} Related. Canon made this link, no quote says it</li>}
    </ul>
  );
}

function RulesTable({ rules, graph, pressed, press }: { rules: WikiRule[]; graph: Graph; pressed: string | null; press: (id: string) => void }) {
  const linked = (rule: string, page: string) => graph.links.some(({ from, to }) => (from === rule && to === page) || (from === page && to === rule));
  const columns = [...graph.sources, ...graph.related];
  // The line that parts the sources from what is only related.
  const parted = (i: number) => (i === graph.sources.length ? styles.parted : undefined);
  return (
    <Table size="lg" className={styles.table} aria-label="Where each rule comes from">
      <TableHead>
        <TableRow>
          {/* Both rows of the header. Carbon passes it to the cell, though its types don't name it. */}
          <TableHeader {...{ rowSpan: 2 }} className={styles.ruleColumn}>Rule</TableHeader>
          <TableHeader colSpan={graph.sources.length} scope="colgroup">Quoted from</TableHeader>
          {graph.related.length > 0 && <TableHeader colSpan={graph.related.length} scope="colgroup" className={styles.parted}>Related to</TableHeader>}
        </TableRow>
        <TableRow>
          {columns.map(({ id, name }, i) => <TableHeader key={id} className={parted(i)}><span className={styles.named}>{name}</span></TableHeader>)}
        </TableRow>
      </TableHead>
      <TableBody>
        {rules.map((rule) => (
          // The whole row is pressed. The button in it is how a keyboard gets there, and its press reaches the row.
          <TableRow key={rule.id} isSelected={pressed === rule.id} className={styles.row} onClick={() => press(rule.id)}>
            <TableCell role="rowheader">
              <button type="button" className={styles.rule} aria-pressed={pressed === rule.id} data-name={rule.title}>
                <span>{rule.title}</span>
              </button>
              {rule.conflict && <span className={styles.clash}>{rule.settled_by ? "Settled by a person" : <><WarningAlt aria-hidden /> Sources disagree</>}</span>}
            </TableCell>
            {columns.map(({ id }, i) => (
              <TableCell key={id} className={parted(i)}>
                {linked(rule.id, id) && (i < graph.sources.length ? quoted("Quoted") : related("Related"))}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/**
 * The column with the pressed rule's words: beside the table with room, under it without. When it is too long for
 * the screen it scrolls on its own, and takes Tab so that a keyboard can scroll it. `of` is what it shows.
 */
function Column({ of, children }: { of: string | null; children: ReactNode }) {
  const column = useRef<HTMLElement>(null);
  const [scrolls, setScrolls] = useState(false);
  useLayoutEffect(() => {
    const el = column.current!;
    el.scrollTop = 0;
    const watch = new ResizeObserver(() => setScrolls(el.scrollHeight > el.clientHeight));
    watch.observe(el);
    watch.observe(el.firstElementChild!);
    return () => watch.disconnect();
  }, [of]);
  return (
    <aside ref={column} className={styles.column} data-open={of !== null || undefined} aria-label="The rule's words and links" tabIndex={scrolls ? 0 : undefined}>
      <div className={styles.words}>{children}</div>
    </aside>
  );
}

/** The pressed rule's links in words: what each is, the page at its other end, and what backs it. */
function LinkList({ company, graph, id }: { company: string; graph: Graph; id: string }) {
  const keep = useAskKeep();
  const links = linksOf(graph, id);
  return (
    <ContainedList className={styles.list} label={`${graph.pages.get(id)!.name}: ${countOfLinks(links.length)}`} kind="on-page">
      {links.map(({ kind, canon, page }) => (
        <ContainedListItem key={`${kind} ${page.id}`}>
          <div className={styles.link}>
            <span className={answer.label}>{kind}</span>
            {page.rule ? (
              <CarbonLink as={Link} href={clauseHref(company, page.rule)} onClick={(e) => plainPress(e) && (keep.from = backToWiki(company))}>{page.name}</CarbonLink>
            ) : (
              <span>{page.name}</span>
            )}
            <Tag className={styles.basis} type={canon ? "warm-gray" : "outline"}>{canon ? "Canon's link" : "Backed by a quote"}</Tag>
          </div>
        </ContainedListItem>
      ))}
    </ContainedList>
  );
}
