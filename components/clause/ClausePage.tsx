"use client";
/**
 * One clause, for someone checking an answer (docs/specs/s1b-clause-page.md): the exact quote first,
 * then the plain words, the policy, its source and any warning. The data comes only through the KbClient provider. It can't use up a question.
 */
import { AILabel, AILabelContent, Button, InlineLoading, InlineNotification, Link as CarbonLink, Tag } from "@carbon/react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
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
import { clauseHref, clausePath, datesOf, sentences } from "./clause.ts";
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

export function ClausePage({ company, name }: { company: TenantOption; name: string }) {
  const kb = useKbClient();
  const keep = useAskKeep();
  // With an answer above the page, the way back is to it. A shared link has none.
  const hasAnswer = useSyncExternalStore(keep.subscribe, () => Boolean(keep.asked?.outcome?.answer), () => false);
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

  const way = (
    <CarbonLink as={Link} className={styles.way} href={sectionHref(company.id, "ask")} onClick={() => keep.opened && (keep.opened.back = true)}>
      {hasAnswer ? "Back to your answer" : "Ask a question"}
    </CarbonLink>
  );
  const { view, failure } = state;
  if (view) return <Clause view={view} company={company.id} way={way} title={title} />;

  return (
    <div className={styles.page}>
      {way}
      {state.missing ? (
        <h1 ref={title} tabIndex={-1} className={styles.title}>{NOT_FOUND}</h1>
      ) : failure ? (
        <>
          <h1 className={styles.title}>{failure.signIn === "not_allowed" ? PANELS.not_allowed.title : failure.signIn ? "Sign in to see this clause" : "This clause didn't load"}</h1>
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
          <h1 className={styles.title}>Clause</h1>
          <InlineLoading description="Loading the clause" />
        </>
      )}
    </div>
  );
}

type ClauseProps = { view: ClauseView; company: string; way: React.ReactNode; title: React.RefObject<HTMLHeadingElement | null> };

function Clause({ view, company, way, title }: ClauseProps) {
  const { other } = view;
  // The data holds this version and the one beside it, never a third. Another source's wording is not a version.
  const versions = [view, ...(other && other.relation !== "disagrees" ? [other] : [])].sort((a, b) => b.version - a.version);
  // The tab and the route announcement name the clause, so two open clauses can be told apart.
  useEffect(() => {
    document.title = `${view.title}, version ${view.version} · Canon`;
  }, [view.title, view.version]);
  return (
    <article className={styles.page} aria-label={view.title}>
      {way}
      <header className={styles.head}>
        <h1 ref={title} tabIndex={-1} className={styles.title}>{view.title}</h1>
        <span className={`${answer.asOf} ${styles.status}`}>
          <Tag type={view.in_force ? "green" : "outline"}>{view.in_force ? "In force" : "Not in force"}</Tag>{" "}
          {view.effective_to ? `Ended ${longDate(view.effective_to)}` : `Since ${longDate(view.effective_from)}`}
        </span>
      </header>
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
      {view.conflict && <InlineNotification className={answer.marker} kind="warning" lowContrast hideCloseButton title="Another source disagrees" subtitle={view.conflict} />}
      {view.needs_review && <InlineNotification className={answer.marker} kind="warning" lowContrast hideCloseButton title="This clause needs review" subtitle="A person has yet to check it." />}
      <figure className={answer.quote}>
        <div className={answer.partHead}><span className={answer.label}>Quoted from source</span></div>
        <blockquote className={answer.quoteText}>{view.quote}</blockquote>
        <figcaption className={answer.source}>
          <strong>Version {view.version}</strong>
          {view.sources.map(({ path }) => (
            <span key={path} className={`${answer.path} ${styles.path}`}>{path}</span>
          ))}
        </figcaption>
      </figure>
      <section>
        <div className={answer.partHead}>
          <span className={answer.label}>In plain words</span>
          <AILabel className={answer.aiLabel} textLabel="How this was made" align="bottom-end" autoAlign={false} size="mini">
            <AILabelContent><p>Written by AI from the quote.</p></AILabelContent>
          </AILabel>
        </div>
        <p className={answer.reading}>
          {sentences(view.summary).map(({ label, text }, i) => (
            <span key={i}>
              {label && <Tag size="sm" type="outline" className={styles.sentence}>{label}</Tag>}
              {text}
            </span>
          ))}
        </p>
      </section>
      <div className={styles.fact}>
        <span className={answer.label}>{view.sources.length > 1 ? "Sources" : "Source"}</span>
        {view.sources.map(({ path, title: name }) => (
          <span key={path} className={answer.asOf}>{name}</span>
        ))}
      </div>
      {/* Part 1 shows no other wording, so the versions are listed here. */}
      <div className={styles.fact}>
        <span className={answer.label}>Versions</span>
        {versions.map((v) => (
          <span key={v.id} className={answer.asOf}>
            {v.id === view.id ? <strong>Version {v.version}, this page</strong> : <CarbonLink as={Link} href={clauseHref(company, v.id)}>Version {v.version}</CarbonLink>}
            <br />
            <span className={answer.age}>{datesOf(v)}</span>
          </span>
        ))}
      </div>
      {view.policy && (
        <div className={styles.fact}>
          <span className={answer.label}>Policy</span>
          <span className={answer.asOf}>{view.policy}</span>
        </div>
      )}
    </article>
  );
}
