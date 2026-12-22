"use client";
/**
 * The Graph view (docs/specs/s3-graph-view.md): how one policy is built, in four lanes from its sources to
 * the links Canon made on its own, or on a phone as one row per rule. Pressing a page follows its links.
 * Data comes only through the KbClient provider, from the same list as the Wiki.
 */
import { ContainedList, ContainedListItem, Link as CarbonLink, Select, SelectItem, SkeletonPlaceholder, Tag } from "@carbon/react";
import { useRouter } from "next/navigation.js";
import { useLayoutEffect, useRef, useState } from "react";
import type { WikiRule } from "../../lib/kb/types.ts";
import { longDate } from "../answer/answer.ts";
import answer from "../answer/answer.module.scss";
import { useAnnouncement } from "../ask/RetryButton.tsx";
import { clauseHref, plainPress } from "../clause/clause.ts";
import { useAskKeep } from "../providers/AskKeepProvider.tsx";
import { EmptyState } from "../shell/EmptyState.tsx";
import { Link } from "../shell/link.ts";
import { SECTIONS } from "../shell/sections.ts";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { ListFailed, useRules, useWide } from "../wiki/WikiPage.tsx";
import { policiesOf } from "../wiki/wiki.ts";
import { byCanon, countOfLinks, graphHref, lanesOf, linksOf, wikiPolicyHref, type Kind, type Lanes, type Page } from "./graph.ts";
import styles from "./graph.module.scss";

const SECTION = SECTIONS.find((s) => s.id === "wiki")!;
const LOADING = "Loading the lanes";
const NO_CANON = "Canon made no links of its own here";

/** The page pressed, and on a phone the row it was pressed in. */
type Pressed = { id: string; row?: string } | null;
/** What every page button needs to know: which is pressed, what it links with, and what pressing does. */
type Follow = { pressed: Pressed; linked: Set<string> | null; press: (id: string, row?: string) => void };

export function GraphPage({ company, policy }: { company: TenantOption; policy?: string }) {
  const { rules, failure, waiting, load, title } = useRules();
  const status = useAnnouncement(failure ? `The lanes didn't load. ${failure.why}` : rules ? "" : LOADING);
  if (rules?.length === 0) return <EmptyState section={SECTION} tenantName={company.name} note={`No rule is in force for ${company.name} today, so there is nothing to browse.`} />;

  return (
    <div className={styles.page}>
      <span role="status" className="cds--visually-hidden">{status}</span>
      {rules ? (
        <Built company={company} rules={rules} policy={policy} title={title} />
      ) : (
        <>
          <h1 ref={title} tabIndex={-1} className={styles.title}>How it's built</h1>
          {failure ? (
            <ListFailed company={company.id} back={graphHref(company.id, policy ?? "")} title="The lanes didn't load" failure={failure} waiting={waiting} onRetry={load} />
          ) : (
            <div className={styles.lanes} aria-hidden data-loading>
              {[2, 5, 1, 1].map((held, lane) => (
                <div key={lane} className={styles.lane}>
                  {Array.from({ length: held }, (_, i) => <SkeletonPlaceholder key={i} className={styles.placeholder} />)}
                </div>
              ))}
            </div>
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
  const lanes = lanesOf(rules, name);
  const [pressed, setPressed] = useState<Pressed>(null);
  const linked = pressed ? new Set([pressed.id, ...linksOf(lanes, pressed.id).map(({ page }) => page.id)]) : null;
  const follow: Follow = {
    pressed,
    linked,
    press: (id, row) => setPressed((was) => (was?.id === id && was.row === row ? null : { id, row })),
  };
  const status = useAnnouncement(pressed ? `${lanes.pages.get(pressed.id)!.name}, ${countOfLinks(linksOf(lanes, pressed.id).length)}` : "");
  const updated = held.map((rule) => rule.effective_from).sort().at(-1)!;

  return (
    <>
      <CarbonLink as={Link} className={styles.back} href={wikiPolicyHref(company.id, name)}>Back to the Wiki</CarbonLink>
      <header className={styles.intro}>
        <h1 ref={title} tabIndex={-1} className={styles.title}>How {name} is built</h1>
        <p className={answer.asOf}>Last updated {longDate(updated)}. Press a page to follow its links.</p>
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
      <ul className={styles.legend}>
        {[false, true].map((canon) => (
          <li key={String(canon)}>
            <svg className={styles.sample} aria-hidden><line x1="0" y1="50%" x2="100%" y2="50%" className={canon ? styles.canon : styles.quote} /></svg>
            {canon ? "Canon's link, dashed" : "Backed by a quote, solid"}
          </li>
        ))}
      </ul>
      <span role="status" className="cds--visually-hidden">{status}</span>
      {wide ? (
        <Board key={name} company={company.id} lanes={lanes} follow={follow} />
      ) : (
        <Rows key={name} company={company.id} lanes={lanes} follow={follow} />
      )}
    </>
  );
}

function PageButton({ page, follow: { pressed, linked, press }, row }: { page: Page; follow: Follow; row?: string }) {
  const mine = pressed?.id === page.id;
  const look = !linked ? "" : mine ? styles.pressed : linked.has(page.id) ? styles.linked : styles.dimmed;
  return (
    <button type="button" className={`${styles.node} ${look}`} data-page={page.id} aria-pressed={mine} onClick={() => press(page.id, row)}>
      {page.name}
    </button>
  );
}

type Ends = Record<string, { left: number; right: number; y: number }>;

/** The four lanes, with each link drawn behind the pages from where they really are. */
function Board({ company, lanes, follow }: { company: string; lanes: Lanes; follow: Follow }) {
  const board = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState<Ends>({});
  useLayoutEffect(() => {
    const el = board.current!;
    const pages = [...el.querySelectorAll<HTMLElement>("[data-page]")];
    const watch = new ResizeObserver(() => {
      const at = el.getBoundingClientRect();
      setEnds(Object.fromEntries(pages.map((node) => {
        const { left, right, top, height } = node.getBoundingClientRect();
        return [node.dataset.page!, { left: left - at.left, right: right - at.left, y: top - at.top + height / 2 }];
      })));
    });
    for (const node of [el, ...pages]) watch.observe(node);
    return () => watch.disconnect();
  }, []);

  const named: [string, Page[]][] = [["Sources", lanes.sources], ["Rules", lanes.rules], ["Policy", [lanes.policy]], ["Canon's links", lanes.canon]];
  const none = lanes.links.some(({ kind }) => byCanon(kind)) ? "Canon's links here join one rule to another" : NO_CANON;

  return (
    <>
      <div ref={board} className={styles.lanes}>
        <svg className={styles.lines} aria-hidden>
          {lanes.links.map(({ from, to, kind }) => {
            const [a, b] = [ends[from], ends[to]].sort((m, n) => (m?.left ?? 0) - (n?.left ?? 0));
            if (!a || !b) return null;
            // Two rules are in one lane, so their link bows out beside it. Canon's bows further, to clear a quote's.
            const bow = a.left === b.left;
            const out = byCanon(kind) ? 28 : 16;
            const mid = (a.right + b.left) / 2;
            const d = bow
              ? `M${a.left},${a.y} C${a.left - out},${a.y} ${b.left - out},${b.y} ${b.left},${b.y}`
              : `M${a.right},${a.y} C${mid},${a.y} ${mid},${b.y} ${b.left},${b.y}`;
            const strength = !follow.pressed ? "" : [from, to].includes(follow.pressed.id) ? styles.strong : styles.faint;
            return <path key={`${from} ${to} ${kind}`} data-link={kind} className={`${byCanon(kind) ? styles.canon : styles.quote} ${strength}`} d={d} />;
          })}
        </svg>
        {named.map(([lane, pages], i) => (
          <section key={lane} className={styles.lane} aria-labelledby={`lane-${i}`}>
            <h2 id={`lane-${i}`} className={answer.label}>{lane}</h2>
            <div className={styles.held}>
              {pages.map((page) => <PageButton key={page.id} page={page} follow={follow} />)}
              {!pages.length && <p className={answer.asOf}>{none}</p>}
            </div>
          </section>
        ))}
      </div>
      {follow.pressed && <LinkList company={company} lanes={lanes} id={follow.pressed.id} />}
    </>
  );
}

/** On a phone: one row per rule, its sources above it, then its policy and any link Canon made below. */
function Rows({ company, lanes, follow }: { company: string; lanes: Lanes; follow: Follow }) {
  return (
    <>
      {!lanes.links.some(({ kind }) => byCanon(kind)) && <p className={answer.asOf}>{NO_CANON}</p>}
      <ul className={styles.rows}>
        {lanes.rules.map((rule) => {
          const links = linksOf(lanes, rule.id);
          const tagged = (page: Page, kind: Kind) => (
            <div key={`${kind} ${page.id}`} className={styles.tagged}>
              <PageButton page={page} follow={follow} row={rule.id} />
              <Basis kind={kind} />
            </div>
          );
          return (
            <li key={rule.id} className={styles.row}>
              {links.filter(({ kind }) => kind === "Quoted from").map(({ page, kind }) => tagged(page, kind))}
              <PageButton page={rule} follow={follow} row={rule.id} />
              {tagged(lanes.policy, "Part of")}
              {links.filter(({ kind }) => byCanon(kind)).map(({ page, kind }) => tagged(page, kind))}
              {follow.pressed?.row === rule.id && <LinkList company={company} lanes={lanes} id={follow.pressed.id} />}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Basis({ kind }: { kind: Kind }) {
  return <Tag className={styles.basis} type={byCanon(kind) ? "warm-gray" : "outline"}>{byCanon(kind) ? "Canon's link" : "Backed by a quote"}</Tag>;
}

/** The pressed page's links in words: what each is, the page at its other end, and what backs it. */
function LinkList({ company, lanes, id }: { company: string; lanes: Lanes; id: string }) {
  const keep = useAskKeep();
  const links = linksOf(lanes, id);
  return (
    <ContainedList className={styles.list} label={`${lanes.pages.get(id)!.name}: ${countOfLinks(links.length)}`} kind="on-page">
      {links.map(({ kind, page }) => (
        <ContainedListItem key={`${kind} ${page.id}`}>
          <div className={styles.link}>
            <span className={answer.label}>{kind}</span>
            {page.rule ? (
              <CarbonLink as={Link} href={clauseHref(company, page.rule)} onClick={(e) => plainPress(e) && (keep.fromWiki = true)}>{page.name}</CarbonLink>
            ) : (
              <span>{page.name}</span>
            )}
            <Basis kind={kind} />
          </div>
        </ContainedListItem>
      ))}
    </ContainedList>
  );
}
