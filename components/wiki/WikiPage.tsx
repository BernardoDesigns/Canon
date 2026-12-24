"use client";
/**
 * The Wiki page (docs/specs/s2b-wiki-page.md): the policies with a count each, and the chosen policy's
 * rules in force, with one search over every rule's title, plain words and quote. With room the two
 * are side by side and the first policy is open. On a phone the policies come first, and a policy opens
 * on its own. Data comes only through the KbClient provider. It can't use up a question.
 */
import { Button, ContainedList, ContainedListItem, InlineNotification, Link as CarbonLink, Search, SkeletonPlaceholder, SkeletonText, Tag } from "@carbon/react";
import { ChevronRight } from "@carbon/icons-react";
import { breakpoints } from "@carbon/layout";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ChangeEvent, type RefObject } from "react";
import type { Result } from "../../lib/kb/client.ts";
import type { WikiRule } from "../../lib/kb/types.ts";
import { longDate, quotedFrom } from "../answer/answer.ts";
import answer from "../answer/answer.module.scss";
import { failureOf, type Failure } from "../ask/outcome.ts";
import { RetryButton, useAnnouncement } from "../ask/RetryButton.tsx";
import { authHref, PANELS } from "../ask/signIn.ts";
import { clauseHref, plainPress, sentences } from "../clause/clause.ts";
import clause from "../clause/clause.module.scss";
import { PlainWordsHead } from "../clause/ClausePage.tsx";
import { useAskKeep } from "../providers/AskKeepProvider.tsx";
import { useKbClient } from "../providers/KbClientProvider.tsx";
import { graphHref } from "../graph/graph.ts";
import { EmptyState } from "../shell/EmptyState.tsx";
import { Link } from "../shell/link.ts";
import { backToWiki, nameInside, sectionHref, SECTIONS } from "../shell/sections.ts";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { countOfMatches, countOfRules, found, inWords, knownText, matchMessage, mentions, NO_POLICY, noMention, pieces, policiesOf } from "./wiki.ts";
import styles from "./wiki.module.scss";

const SECTION = SECTIONS.find((s) => s.id === "wiki")!;
/** The room for two panes: Carbon's md breakpoint, 42rem. */
const TWO_PANES = `(min-width: ${breakpoints.md.width})`;
const LOADING = "Loading the wiki";
const NOT_LOADED = "The Wiki didn't load";
const signInWhy = (page: string) => ({
  signed_out: `${page[0]!.toUpperCase()}${page.slice(1)} is for people on Canon's list. You'll come back to it.`,
  not_allowed: `Use an account that is on Canon's list to read ${page}.`,
});

/** What loading gave so far. A failure stays while it is tried again, with `waiting`. */
type State<T> = { list?: T[]; failure?: Failure; waiting: boolean };

const isList = (data: unknown): data is WikiRule[] =>
  Array.isArray(data) && data.every((rule) => typeof rule?.title === "string" && typeof rule.quote === "string" && typeof rule.summary === "string" && Array.isArray(rule.topics));

/** The company's rules in force, loaded once. */
export function useRules(focus?: RefObject<HTMLHeadingElement | null>) {
  const { list: rules, ...rest } = useList(useKbClient().wiki, isList, focus);
  return { rules, ...rest };
}

/** A list from the data client, loaded once, and the ref of the title that takes the focus after "Try again": `focus`, or its own. */
export function useList<T>(get: () => Promise<Result<T[]>>, valid: (data: unknown) => data is T[], focus?: RefObject<HTMLHeadingElement | null>) {
  const [state, setState] = useState<State<T>>({ waiting: true });
  const latest = useRef(0);
  const own = useRef<HTMLHeadingElement>(null);
  const title = focus ?? own;
  const failedBefore = useRef(false);
  /** The title had the focus while the list loaded. Some pages put up another one with the list. */
  const onTitle = useRef(false);

  const load = useCallback(() => {
    const mine = ++latest.current;
    setState((was) => ({ ...was, waiting: true }));
    // A lost connection rejects. Every other failure is a result.
    void get().catch(() => null).then((reply) => {
      if (mine !== latest.current) return;
      onTitle.current = title.current !== null && document.activeElement === title.current;
      if (reply?.ok && valid(reply.data)) return setState({ list: reply.data, waiting: false });
      setState({ failure: failureOf(reply, Date.now()), waiting: false });
    });
  }, [get, valid, title]);
  useEffect(() => {
    load();
    return () => void latest.current++;
  }, [load]);

  // "Try again" goes when the list loads, and so may the title that had the focus: to the page's title.
  useEffect(() => {
    if (state.list && (failedBefore.current || onTitle.current) && document.activeElement === document.body) title.current?.focus();
    failedBefore.current = Boolean(state.failure);
  }, [state.list, state.failure]);

  return { ...state, load, title };
}

/** The list didn't load: why, and the one way on. `back` is where signing in comes back to, and `page` is what it is for. */
export function ListFailed({ company, back, title, page = "the Wiki", failure, waiting, onRetry }: { company: string; back: string; title: string; page?: string; failure: Failure; waiting: boolean; onRetry: () => void }) {
  return (
    <div className={styles.failed}>
      <InlineNotification
        className={answer.marker}
        kind={failure.waitSeconds > 0 ? "warning" : "error"}
        aria-live="off"
        lowContrast
        hideCloseButton
        title={title}
        subtitle={failure.signIn ? signInWhy(page)[failure.signIn] : failure.why}
      />
      {failure.signIn ? (
        <Button size="lg" href={authHref(failure.signIn, company, back)}>{PANELS[failure.signIn].action}</Button>
      ) : (
        failure.canAskAgain && <RetryButton failure={failure} waiting={waiting} onRetry={onRetry} action="Try again" acting="Trying again" />
      )}
    </div>
  );
}

/** `demo` is the read-only demo, where Ask can't be given a question. `policy` is the one to open on. */
export function WikiPage({ company, demo, policy }: { company: TenantOption; demo?: boolean; policy?: string }) {
  const { rules, failure, waiting, load, title } = useRules();
  const status = useAnnouncement(failure ? `${NOT_LOADED}. ${failure.why}` : rules ? "" : LOADING);
  if (rules?.length === 0) return <EmptyState section={SECTION} titleRef={title} tenantName={company.name} note={`No rule is in force for ${nameInside(company)} today, so there is nothing to browse.`} />;

  return (
    <div className={styles.page} data-shelf-room="wiki">
      <header className={styles.intro}>
        <h1 ref={title} tabIndex={-1} className={styles.title}>{SECTION.label}</h1>
        {rules && <p className={answer.asOf}>{knownText(nameInside(company), policiesOf(rules).length, rules.length)}</p>}
        {!rules && !failure && (
          <div className={answer.oneCell} aria-hidden>
            <p className={`${answer.asOf} ${answer.heldSpace}`}>{knownText(nameInside(company), 10, 10)}</p>
            <div className={styles.overLine}><SkeletonText /></div>
          </div>
        )}
      </header>
      <span role="status" className="cds--visually-hidden">{status}</span>
      {rules ? (
        <Browse company={company} rules={rules} demo={demo} policy={policy} />
      ) : failure ? (
        <ListFailed company={company.id} back={sectionHref(company.id, "wiki")} title={NOT_LOADED} failure={failure} waiting={waiting} onRetry={load} />
      ) : (
        <>
          <div className={styles.search} aria-hidden><SkeletonPlaceholder className={styles.searchHeld} /></div>
          <div className={styles.panes} aria-hidden data-loading>
            <div className={styles.side}><SkeletonText paragraph lineCount={8} /></div>
            <div className={styles.pane}><SkeletonText heading /><SkeletonText paragraph lineCount={9} /></div>
          </div>
        </>
      )}
    </div>
  );
}

function subscribeWide(changed: () => void) {
  const wide = matchMedia(TWO_PANES);
  wide.addEventListener("change", changed);
  return () => wide.removeEventListener("change", changed);
}

/** Whether there is room for things side by side. */
export const useWide = () => useSyncExternalStore(subscribeWide, () => matchMedia(TWO_PANES).matches, () => false);

function Browse({ company, rules, demo, policy }: { company: TenantOption; rules: WikiRule[]; demo?: boolean; policy?: string }) {
  const keep = useAskKeep();
  const wide = useWide();
  const [query, setQuery] = useState("");
  /** The policy last pressed, and the one pressed during this search, which narrows the list of matches to it. */
  const [picked, setPicked] = useState(() => {
    // The browser's Back brings back the address the Wiki was first opened with, so the policy last seen goes first.
    const first = keep.policy ?? policy;
    return rules.some((rule) => (rule.policy ?? NO_POLICY) === first) ? first! : null;
  });
  const [within, setWithin] = useState<string | null>(null);
  const q = query.trim();
  const policies = useMemo(() => policiesOf(rules), [rules]);
  const matched = policies.map(({ name, rules: held }) => ({ name, rules: q ? held.filter((rule) => found(rule, q)) : held }));
  const total = matched.reduce((sum, policy) => sum + policy.rules.length, 0);
  const current = wide ? (q ? within : (picked ?? policies[0]!.name)) : picked;
  const status = useAnnouncement(q ? matchMessage(total, q) : "");

  // On a phone the list and a policy's rules replace each other, and the focus goes with what was pressed.
  const list = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const cameFrom = useRef<string | null>(null);
  useLayoutEffect(() => {
    const from = cameFrom.current;
    if (!from || wide) return;
    if (picked) heading.current?.focus();
    else list.current?.querySelector<HTMLButtonElement>(`[data-policy="${CSS.escape(from)}"] button`)?.focus();
  }, [picked]);

  function open(name: string) {
    cameFrom.current = name;
    // Not on a phone, where the Wiki opens on the list of policies.
    if (wide) keep.policy = name;
    setPicked(name);
    if (q) setWithin(name);
  }

  const none = q && total === 0 ? (
    <section className={styles.none} aria-label="No results">
      <p className={answer.title}>{noMention(q)}</p>
      <p className={answer.asOf}>
        Search looks at each rule's title, its plain words and its quote. Try another word, or {demo ? "see the questions the demo can answer" : "ask Canon the question instead"}.
      </p>
      {/* On the live page the words searched for are in the Ask page's box, and not sent. The demo has no box. */}
      <CarbonLink as={Link} href={sectionHref(company.id, "ask")} onClick={(e) => !demo && plainPress(e) && (keep.draft = { value: q, date: null, sent: null })}>
        {demo ? "See the suggested questions" : `Ask “${q}”`}
      </CarbonLink>
    </section>
  ) : null;
  const shown = matched.find((policy) => policy.name === current)?.rules ?? matched.flatMap((policy) => policy.rules);

  return (
    <>
      <div className={styles.search}>
        <Search
          size="lg"
          labelText="Search the wiki"
          placeholder="Search the rules, like refund"
          closeButtonLabelText="Clear search"
          value={query}
          onChange={(e: ChangeEvent<HTMLInputElement>) => {
            setQuery(e.target.value);
            setWithin(null);
          }}
        />
      </div>
      <span role="status" className="cds--visually-hidden">{status}</span>
      {!wide && !current && none}
      <div className={styles.panes}>
        {(wide || !current) && (
          <nav ref={list} aria-label="Policies" className={wide ? styles.side : styles.pane}>
            <ContainedList className={styles.policies} label="Policies" kind="on-page" size="md">
              {matched.map(({ name, rules: held }) => (
                <ContainedListItem
                  key={name}
                  data-policy={name}
                  onClick={() => open(name)}
                  renderIcon={ChevronRight}
                  aria-current={name === current || undefined}
                  className={q && held.length ? styles.hit : undefined}
                >
                  <span className={styles.policy}>
                    <span className={styles.named} data-name={name}>{name}</span>
                    <span aria-hidden>{held.length}</span>
                    <span className="cds--visually-hidden">, {q ? countOfMatches(held.length) : countOfRules(held.length)}</span>
                  </span>
                </ContainedListItem>
              ))}
            </ContainedList>
          </nav>
        )}
        {(wide || current) && (
          <section className={styles.pane} aria-label={current ?? "Results"}>
            {!wide && (
              <CarbonLink
                as={Link}
                className={styles.back}
                href={sectionHref(company.id, "wiki")}
                onClick={(e) => {
                  if (!plainPress(e)) return;
                  e.preventDefault();
                  setPicked(null);
                  setWithin(null);
                }}
              >
                Back to policies
              </CarbonLink>
            )}
            {current && <h2 ref={heading} tabIndex={-1} className={styles.heading}>{current}</h2>}
            {/* The table needs room, so a phone is told before the press and gets no link. */}
            {current && (wide ? (
              <CarbonLink as={Link} className={styles.back} href={graphHref(company.id, current)}>See how it's built</CarbonLink>
            ) : (
              <p className={styles.elsewhere}>See how it's built on a desktop or laptop.</p>
            ))}
            {none ?? (
              <>
                {!current && q && <p className={answer.label}>{matchMessage(total, q)}</p>}
                {current && q && !shown.length && <p className={answer.asOf}>No rule in {current} mentions “{q}”</p>}
                <ul className={styles.rules}>
                  {shown.map((rule) => (
                    <Rule key={rule.id} rule={rule} company={company.id} query={q} showPolicy={!current} />
                  ))}
                </ul>
              </>
            )}
          </section>
        )}
      </div>
    </>
  );
}

/** `text` with every mention of the search marked. One span, so that a link's layout keeps the spaces around a mark. */
function Marked({ text, query }: { text: string; query: string }) {
  return <span>{pieces(text, query).map((piece, i) => (i % 2 ? <mark key={i} className={clause.mark}>{piece}</mark> : piece))}</span>;
}

function Rule({ rule, company, query, showPolicy }: { rule: WikiRule; company: string; query: string; showPolicy: boolean }) {
  const keep = useAskKeep();
  return (
    <li className={styles.rule}>
      <div className={styles.name}>
        <CarbonLink as={Link} href={clauseHref(company, rule.id)} onClick={(e) => plainPress(e) && (keep.from = backToWiki(company))}>
          <Marked text={rule.title} query={query} />
        </CarbonLink>
        {rule.conflict && <Tag className={styles.flag} type={rule.settled_by ? "gray" : "warm-gray"}>{rule.settled_by ? "Settled by a person" : "Sources disagree"}</Tag>}
        {rule.changed && <Tag className={styles.flag} type="outline">Changed {longDate(rule.effective_from)}</Tag>}
        {rule.needs_review && <Tag className={styles.flag} type="gray">Needs review</Tag>}
      </div>
      {showPolicy && <span className={answer.label}>{rule.policy ?? NO_POLICY}</span>}
      <div>
        <PlainWordsHead align="bottom-start" />
        <p className={answer.asOf}>
          {sentences(rule.summary).map(({ label, text }, i) => (
            <span key={i}>
              {label && <Tag size="sm" type="outline" className={clause.sentence}>{label}</Tag>}
              <Marked text={text} query={query} />
            </span>
          ))}
        </p>
      </div>
      {/* A match only in the quote is shown with the quote, whole, so that there is something to mark. */}
      {query && !inWords(rule, query) && mentions(rule.quote, query) && (
        <figure className={`${answer.quote} ${styles.quoted}`}>
          <div className={answer.partHead}><span className={answer.label}>{quotedFrom(rule.sources[0]?.path)}</span></div>
          <blockquote className={answer.quoteText}><Marked text={rule.quote} query={query} /></blockquote>
        </figure>
      )}
    </li>
  );
}
