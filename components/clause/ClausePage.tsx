"use client";
/**
 * One clause, for someone checking an answer (docs/specs/s1b-clause-page.md, s1b-2-clause-comparison.md): the plain
 * words, any warning, then the evidence, the exact quote with the other wording under it. The data comes only through
 * the KbClient provider. It can't use up a question.
 */
import { AILabel, AILabelContent, Button, Callout, InlineLoading, InlineNotification, Link as CarbonLink, Tag } from "@carbon/react";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import type { ClauseView } from "../../lib/kb/types.ts";
import { longDate } from "../answer/answer.ts";
import answer from "../answer/answer.module.scss";
import { failureOf, type Failure } from "../ask/outcome.ts";
import { RetryButton } from "../ask/RetryButton.tsx";
import { authHref, PANELS } from "../ask/signIn.ts";
import { useAskKeep } from "../providers/AskKeepProvider.tsx";
import { useKbClient } from "../providers/KbClientProvider.tsx";
import { sectionHref } from "../shell/sections.ts";
import { Link } from "../shell/link.ts";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { clausePath, CONFLICT_READING, datesOf, sentences } from "./clause.ts";
import { ClauseLink, Evidence } from "./Evidence.tsx";
import styles from "./clause.module.scss";

export const NOT_FOUND = "No such clause for this company.";
/** Why a sign-in is asked for, in the clause page's words and not the Ask API's. */
const SIGN_IN_WHY = {
  signed_out: "Clauses are for people on Canon's list. You'll come back to this clause.",
  not_allowed: "Use an account that is on Canon's list to read this clause.",
};

/** What loading gave so far. A failure stays while it is tried again, with `waiting`. */
type State = { view?: ClauseView; failure?: Failure; missing?: boolean; waiting: boolean };

const isView = (data: Partial<ClauseView> | null | undefined): data is ClauseView =>
  typeof data?.quote === "string" && typeof data.title === "string" && Array.isArray(data.sources);

/**
 * With `panel`, the clause is in the panel beside the answer (docs/specs/s1c-clause-panel.md): the panel brings its own header, so
 * there is no way back here, the title is a level-two heading and takes the focus, and a link to another clause swaps the panel.
 */
export function ClausePage({ company, name, panel }: { company: TenantOption; name: string; panel?: { onSwap: (clauseId: string) => void } }) {
  const Heading = panel ? "h2" : "h1";
  const kb = useKbClient();
  const keep = useAskKeep();
  // With an answer above the page, the way back is to it. A shared link has none.
  const hasAnswer = useSyncExternalStore(keep.subscribe, () => Boolean(keep.asked?.outcome?.answer), () => false);
  // Opened from the Wiki or Review, the way back is to it, whatever is on the Ask page.
  const from = useSyncExternalStore(keep.subscribe, () => keep.from, () => null);
  const [state, setState] = useState<State>({ waiting: true });
  const latest = useRef(0);
  const title = useRef<HTMLHeadingElement>(null);
  const failedBefore = useRef(false);

  const load = useCallback(() => {
    const mine = ++latest.current;
    setState((was) => ({ ...was, waiting: true }));
    // A lost connection rejects. Every other failure is a result.
    void kb.clause(name).catch(() => null).then((reply) => {
      if (mine !== latest.current) return;
      if (reply?.ok && isView(reply.data)) return setState({ view: reply.data, waiting: false });
      const missing = reply !== null && !reply.ok && reply.state === "not_found";
      setState({ failure: failureOf(reply, Date.now()), missing, waiting: false });
    });
  }, [kb, name]);
  useEffect(() => {
    load();
    return () => void latest.current++;
  }, [load]);

  // "Try again" goes when the clause loads, and the focus goes with it: to the clause's title.
  useEffect(() => {
    if (state.view && failedBefore.current && document.activeElement === document.body) title.current?.focus();
    failedBefore.current = Boolean(state.failure);
  }, [state.view, state.failure]);

  // In the panel, the title takes the focus when the clause comes, or why it can't be shown, and while it loads.
  useEffect(() => {
    if (panel) title.current?.focus({ preventScroll: true });
  }, [state.view, state.missing, Boolean(state.failure)]);

  const way = panel ? null : from ? (
    <CarbonLink as={Link} className={styles.way} href={from.href}>
      {from.label}
    </CarbonLink>
  ) : (
    <CarbonLink as={Link} className={styles.way} href={sectionHref(company.id, "ask")} onClick={() => keep.opened && (keep.opened.back = true)}>
      {hasAnswer ? "Back to your answer" : "Ask a question"}
    </CarbonLink>
  );
  const { view, failure } = state;
  if (view) return <Clause view={view} company={company.id} way={way} title={title} panel={panel} />;

  return (
    <div className={styles.page}>
      {way}
      {state.missing ? (
        <Heading ref={title} tabIndex={-1} className={styles.title}>{NOT_FOUND}</Heading>
      ) : failure ? (
        <>
          <Heading ref={title} tabIndex={-1} className={styles.title}>{failure.signIn === "not_allowed" ? PANELS.not_allowed.title : failure.signIn ? "Sign in to see this clause" : "This clause didn't load"}</Heading>
          <InlineNotification
            className={answer.marker}
            kind={failure.waitSeconds > 0 ? "warning" : "error"}
            lowContrast
            hideCloseButton
            title={failure.signIn ? SIGN_IN_WHY[failure.signIn] : failure.why}
          />
          <div className={answer.actions}>
            {failure.signIn ? (
              <Button size="lg" href={authHref(failure.signIn, company.id, clausePath(company.id, name))}>{PANELS[failure.signIn].action}</Button>
            ) : (
              failure.canAskAgain && <RetryButton failure={failure} waiting={state.waiting} onRetry={load} action="Try again" acting="Trying again" />
            )}
          </div>
        </>
      ) : (
        <>
          <Heading ref={title} tabIndex={-1} className={styles.title}>Clause</Heading>
          <InlineLoading description="Loading the clause" />
        </>
      )}
    </div>
  );
}

/** The label over a clause's plain words, saying AI wrote them. `align` is where its explanation opens. */
export function PlainWordsHead({ align = "bottom-end" }: { align?: "bottom-end" | "bottom-start" }) {
  return (
    <div className={answer.partHead}>
      <span className={answer.label}>In plain words</span>
      <AILabel className={answer.aiLabel} textLabel="How this was made" align={align} autoAlign={false} size="mini">
        <AILabelContent><p>Written by AI from the quote.</p></AILabelContent>
      </AILabel>
    </div>
  );
}

/** In place of "Another source disagrees" once a person has answered: who Canon quotes now, and that the documents still differ. */
function Settled({ view, by, company, onSwap }: { view: ClauseView; by: string; company: string; onSwap?: (clauseId: string) => void }) {
  const titleId = useId();
  return (
    <Callout className={answer.marker} kind="info" lowContrast titleId={titleId} title="Settled by a person" subtitle={view.conflict ?? undefined}>
      <div className={styles.reading}>
        <p>{by === view.id ? "This is the person's answer, and Canon quotes it on this. The documents still disagree." : "The documents still disagree. Canon quotes the person's answer on this."}</p>
        {by !== view.id && <ClauseLink company={company} id={by} onSwap={onSwap} aria-describedby={titleId}>Read the person's answer</ClauseLink>}
      </div>
    </Callout>
  );
}

type ClauseProps ={ view: ClauseView; company: string; way: React.ReactNode; title: React.RefObject<HTMLHeadingElement | null>; panel?: { onSwap: (clauseId: string) => void } };

function Clause({ view, company, way, title, panel }: ClauseProps) {
  const { other } = view;
  const reading = view.conflict_kind && CONFLICT_READING[view.conflict_kind];
  const Heading = panel ? "h2" : "h1";
  // The tab and the route announcement name the clause, so two open clauses can be told apart. The panel leaves the page's own title.
  useEffect(() => {
    if (!panel) document.title = `${view.title}, version ${view.version} · Canon`;
  }, [view.title, view.version, panel]);
  return (
    <article className={styles.page} aria-label={view.title}>
      {way}
      <header className={styles.head}>
        <Heading ref={title} tabIndex={-1} className={styles.title}>{view.title}</Heading>
        <span className={`${answer.asOf} ${styles.status}`}>
          <Tag type={view.in_force ? "green" : "outline"}>{view.in_force ? "In force" : "Not in force"}</Tag>{" "}
          {view.effective_to ? `Ended ${longDate(view.effective_to)}` : `Since ${longDate(view.effective_from)}`}
        </span>
      </header>
      {/* The meaning leads, then any warning, then the evidence one scroll below. */}
      <section className={styles.lead}>
        <PlainWordsHead />
        <p className={`${answer.reading} ${styles.plain}`}>
          {sentences(view.summary).map(({ label, text }, i) => (
            <span key={i}>
              {label && <Tag size="sm" type="outline" className={styles.sentence}>{label}</Tag>}
              {text}
            </span>
          ))}
        </p>
      </section>
      {view.effective_to && !view.in_force && (
        <InlineNotification
          className={answer.marker}
          kind="warning"
          lowContrast
          hideCloseButton
          title="This version is no longer in force"
          subtitle={other?.relation === "newer" ? `Version ${other.version} replaced it on ${longDate(other.effective_from)}.` : `It ended on ${longDate(view.effective_to)}.`}
        />
      )}
      {view.settled_by && <Settled view={view} by={view.settled_by} company={company} onSwap={panel?.onSwap} />}
      {view.conflict && !view.settled_by && (
        <InlineNotification className={answer.marker} kind="warning" lowContrast hideCloseButton title="Another source disagrees" subtitle={view.conflict}>
          {reading && (
            <div className={styles.reading}>
              <Tag size="sm" type="outline">{reading.tag}</Tag>
              <p>{reading.means}</p>
              <p>This is Canon's reading. A person hasn't settled it.</p>
            </div>
          )}
        </InlineNotification>
      )}
      {view.needs_review && <InlineNotification className={answer.marker} kind="warning" lowContrast hideCloseButton title="This clause needs review" subtitle="A person has yet to check it." />}
      <Evidence view={view} company={company} onSwap={panel?.onSwap} />
      {!other && (
        <>
          <div className={styles.fact}>
            <span className={answer.label}>{view.sources.length > 1 ? "Sources" : "Source"}</span>
            {view.sources.map(({ path, title: name }) => (
              <span key={path} className={answer.asOf}>{name}</span>
            ))}
          </div>
          <div className={styles.fact}>
            <span className={answer.label}>Versions</span>
            <span className={answer.asOf}>
              <strong>Version {view.version}, this page</strong>
              <br />
              <span className={answer.age}>{datesOf(view)}</span>
            </span>
          </div>
        </>
      )}
      {view.policy && (
        <div className={styles.fact}>
          <span className={answer.label}>Policy</span>
          <span className={answer.asOf}>{view.policy}</span>
        </div>
      )}
    </article>
  );
}
