"use client";
/**
 * The Graph view (docs/specs/s3-graph-view.md): how one policy is built, in four lanes from its sources to
 * what else it relates to. Pressing a page follows its links. Below 42rem the lanes don't fit, and one
 * message stands in their place. Data comes only through the KbClient provider, from the same list as the Wiki.
 */
import { ContainedList, ContainedListItem, Link as CarbonLink, Select, SelectItem, SkeletonPlaceholder, Tag } from "@carbon/react";
import { Laptop } from "@carbon/pictograms-react";
import { useRouter } from "next/navigation.js";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
import { byCanon, countOfLinks, graphHref, lanesOf, linksOf, wikiPolicyHref, type Lanes, type Page } from "./graph.ts";
import styles from "./graph.module.scss";

const SECTION = SECTIONS.find((s) => s.id === "wiki")!;
const LOADING = "Loading the lanes";

/** What every page button needs to know: which is pressed, what it links with, and what pressing does. */
type Follow = { pressed: string | null; linked: Set<string> | null; press: (id: string) => void };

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
            <div className={`${styles.lanes} ${styles.loading}`} aria-hidden data-loading>
              {[2, 5, 1, 1].map((held, lane) => (
                <div key={lane} className={`${styles.lane} ${lane === 2 ? styles.top : ""}`}>
                  <div className={styles.held}>
                    {Array.from({ length: held }, (_, i) => <SkeletonPlaceholder key={i} className={styles.placeholder} />)}
                  </div>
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
  const [pressed, setPressed] = useState<string | null>(null);
  const linked = pressed ? new Set([pressed, ...linksOf(lanes, pressed).map(({ page }) => page.id)]) : null;
  const follow: Follow = { pressed, linked, press: (id) => setPressed((was) => (was === id ? null : id)) };
  const status = useAnnouncement(pressed ? `${lanes.pages.get(pressed)!.name}, ${countOfLinks(linksOf(lanes, pressed).length)}` : "");
  const keep = useAskKeep();
  useEffect(() => {
    if (wide) keep.policy = name;
  }, [keep, wide, name]);
  const updated = held.map((rule) => rule.effective_from).sort().at(-1)!;
  const back = <CarbonLink as={Link} className={styles.back} href={wikiPolicyHref(company.id, name)}>Back to the Wiki</CarbonLink>;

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
      <Board key={name} company={company.id} lanes={lanes} follow={follow} />
    </>
  );
}

function PageButton({ page, follow: { pressed, linked, press } }: { page: Page; follow: Follow }) {
  const mine = pressed === page.id;
  const look = !linked ? "" : mine ? styles.pressed : linked.has(page.id) ? styles.linked : styles.dimmed;
  return (
    <button type="button" className={`${styles.node} ${look}`} data-page={page.id} aria-pressed={mine} onClick={() => press(page.id)}>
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

  const named: [string, Page[]][] = [["Sources", lanes.sources], ["Rules", lanes.rules], ["Policy", [lanes.policy]], ["Related", lanes.related]];

  return (
    <>
      <div ref={board} className={styles.lanes}>
        <svg className={styles.lines} aria-hidden>
          {lanes.links.map(({ from, to, kind }) => {
            const [a, b] = [ends[from], ends[to]].sort((m, n) => (m?.left ?? 0) - (n?.left ?? 0));
            if (!a || !b) return null;
            // Two rules are in one lane, so their link bows out beside it. Where two rules have two links, the
            // naming one bows further and reaches past the other's ends, so both can be seen.
            const bow = a.left === b.left;
            const [out, past] = kind === "Sources disagree" ? [14, -8] : [28, 8];
            const [top, foot] = a.y < b.y ? [a.y - past, b.y + past] : [a.y + past, b.y - past];
            const mid = (a.right + b.left) / 2;
            const d = bow
              ? `M${a.left},${top} C${a.left - out},${top} ${b.left - out},${foot} ${b.left},${foot}`
              : `M${a.right},${a.y} C${mid},${a.y} ${mid},${b.y} ${b.left},${b.y}`;
            const strength = !follow.pressed ? "" : [from, to].includes(follow.pressed) ? styles.strong : styles.faint;
            return <path key={`${from} ${to} ${kind}`} data-link={kind} className={`${byCanon(kind) ? styles.canon : styles.quote} ${strength}`} d={d} />;
          })}
        </svg>
        {named.map(([lane, pages], i) => (
          <section key={lane} className={`${styles.lane} ${lane === "Policy" ? styles.top : ""}`} aria-labelledby={`lane-${i}`}>
            <h2 id={`lane-${i}`} className={answer.label}>{lane}</h2>
            <div className={styles.held}>
              {pages.map((page) => <PageButton key={page.id} page={page} follow={follow} />)}
              {!pages.length && <p className={answer.asOf}>Nothing related here</p>}
            </div>
          </section>
        ))}
      </div>
      {follow.pressed && <LinkList company={company} lanes={lanes} id={follow.pressed} />}
    </>
  );
}

/** The pressed page's links in words: what each is, the page at its other end, and what backs it. */
function LinkList({ company, lanes, id }: { company: string; lanes: Lanes; id: string }) {
  const keep = useAskKeep();
  const links = linksOf(lanes, id);
  return (
    <ContainedList className={styles.list} label={`${lanes.pages.get(id)!.name}: ${countOfLinks(links.length)}`} kind="on-page">
      {links.map(({ kind, canon, page }) => (
        <ContainedListItem key={`${kind} ${page.id}`}>
          <div className={styles.link}>
            <span className={answer.label}>{kind}</span>
            {page.rule ? (
              <CarbonLink as={Link} href={clauseHref(company, page.rule)} onClick={(e) => plainPress(e) && (keep.fromWiki = true)}>{page.name}</CarbonLink>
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
