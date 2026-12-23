"use client";
/**
 * The Evals page (docs/specs/s7-eval-score.md): one score for a run, how it moved since the run before, then every run,
 * every question behind it, and why each one passed or failed (docs/specs/s8-eval-question.md). Each view is an address, so
 * the browser's Back button goes one view back.
 */
import { InlineNotification, Link as CarbonLink, preview__IconIndicator as IconIndicator, SkeletonPlaceholder, SkeletonText } from "@carbon/react";
import { useCallback, useLayoutEffect, useRef, type CSSProperties, type RefObject } from "react";
import type { Result as Reply } from "../../lib/kb/client.ts";
import type { EvalRun, EvalRunSummary } from "../../lib/kb/types.ts";
import { longDate } from "../answer/answer.ts";
import answer from "../answer/answer.module.scss";
import { useAnnouncement } from "../ask/RetryButton.tsx";
import { useKbClient } from "../providers/KbClientProvider.tsx";
import { EmptyState } from "../shell/EmptyState.tsx";
import { Link } from "../shell/link.ts";
import { SECTIONS } from "../shell/sections.ts";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { ListFailed, useList } from "../wiki/WikiPage.tsx";
import { evalsHref, happened, longWhen, movedWords, newQuestions, scoredRuns, shortWhen, usualDay, wrongFirst, type Place, type ScoredRun } from "./evals.ts";
import styles from "./evals.module.scss";
import { Question } from "./Question.tsx";

const SECTION = SECTIONS.find((s) => s.id === "evals")!;
const PAGE = "the Evals page";
const LOADING = "Loading the eval runs";
const NOT_LOADED = "The eval runs didn't load";

const isList = (data: unknown): data is EvalRunSummary[] => Array.isArray(data) && data.every((run) => typeof run?.id === "string" && typeof run.started === "string" && run.score !== undefined);
const isRun = (data: unknown): data is EvalRun[] => Array.isArray(data) && Array.isArray(data[0]?.results) && data[0].results.every((r: EvalRun["results"][number]) => typeof r?.question === "string" && Array.isArray(r.failures) && typeof r.answer?.escalate === "boolean");

type Title = RefObject<HTMLHeadingElement | null>;

export function EvalsPage({ company, ...place }: { company: TenantOption } & Place) {
  const kb = useKbClient();
  const { list, failure, waiting, load, title } = useList(kb.evalRuns, isList);
  const status = useAnnouncement(failure ? `${NOT_LOADED}. ${failure.why}` : list ? "" : LOADING);
  const runs = list && scoredRuns(list);
  if (runs?.length === 0) return <EmptyState section={SECTION} tenantName={company.name} note={`No live eval run yet for ${company.name}.`} />;
  if (runs) return <Views company={company} runs={runs} title={title} {...place} />;

  return (
    <div className={styles.page}>
      <span role="status" className="cds--visually-hidden">{status}</span>
      <header className={styles.stack}>
        <h1 ref={title} tabIndex={-1} className={styles.title}>{SECTION.label}</h1>
        {!failure && <SkeletonText />}
      </header>
      {failure ? (
        <ListFailed company={company.id} back={evalsHref(company.id, place)} title={NOT_LOADED} page={PAGE} failure={failure} waiting={waiting} onRetry={load} />
      ) : (
        <SkeletonPlaceholder className={styles.held} aria-hidden data-loading />
      )}
    </div>
  );
}

/** An address for a run that isn't there opens the latest. */
function Views({ company, runs, title, ...place }: { company: TenantOption; runs: ScoredRun[]; title: Title } & Place) {
  const run = runs.find((r) => r.id === place.run) ?? runs.at(-1)!;
  const questions = Boolean(place.questions || place.question);
  const view = `${run.id} ${questions} ${place.question}`;

  // The link that was pressed is gone, and the focus with it: on to the new view's title.
  const was = useRef(view);
  useLayoutEffect(() => {
    if (was.current === view) return;
    was.current = view;
    if (document.activeElement === document.body) title.current?.focus({ preventScroll: true });
  }, [view, title]);

  // The list and its questions share one load, so going between them is instant.
  const props = { company, runs, run, title };
  return questions ? <Questions key={run.id} {...props} open={place.question} /> : <Score key={run.id} {...props} />;
}

type ViewProps = { company: TenantOption; runs: ScoredRun[]; run: ScoredRun; title: Title };

function Score({ company, runs, run, title }: ViewProps) {
  const latest = run === runs.at(-1);
  const { score, answered_right, missed_handoffs, added } = run.score;
  const { words, down } = movedWords(run.score, run === runs[0]);
  const leaked = run.summary.leak_test === "fail";
  return (
    <div className={styles.page}>
      {!latest && <CarbonLink as={Link} className={styles.way} href={evalsHref(company.id)}>Back to the latest run</CarbonLink>}
      <header className={styles.stack}>
        <h1 ref={title} tabIndex={-1} className={styles.title}>{SECTION.label}</h1>
        <p className={answer.asOf}>{run.summary.total} test questions for {company.name}, {latest ? "last run" : "run"} {longWhen(run.started)}.</p>
      </header>
      {leaked && <InlineNotification className={answer.marker} kind="error" aria-live="off" lowContrast hideCloseButton title="Another company's documents were used" subtitle="At least one answer in this run used them. That should never happen." />}
      <div className={styles.stack}>
        <p className={styles.score} data-score><span className="cds--visually-hidden">Score </span>{score}</p>
        {down ? <IconIndicator className={`${answer.status} ${styles.wrong}`} kind="failed" label={words} /> : <p className={answer.reading}>{words}</p>}
        {added > 0 && <p className={answer.asOf}>{newQuestions(added)} in this run. {added === 1 ? "It doesn't" : "They don't"} count in that comparison.</p>}
      </div>
      <dl className={styles.parts}>
        <div><dt>Answered right</dt><dd>{answered_right}%</dd></div>
        <div><dt>Minus missed handoffs</dt><dd>{missed_handoffs}%</dd></div>
      </dl>
      <CarbonLink as={Link} className={styles.way} href={evalsHref(company.id, { run: latest ? undefined : run.id, questions: true })}>See every question</CarbonLink>
      <section className={styles.stack}>
        <h2 className={answer.title}>Every run</h2>
        <ol className={styles.runs}>
          {runs.map((r) => (
            <li key={r.id}>
              <Link className={styles.run} href={evalsHref(company.id, { run: r === runs.at(-1) ? undefined : r.id })} aria-current={r === run || undefined}>
                <span>{shortWhen(r.started)}</span>
                <span className={styles.bar} style={{ "--score": `${Math.max(0, r.score.score)}%` } as CSSProperties} aria-hidden />
                <span className={styles.points}><span className="cds--visually-hidden">score </span>{r.score.score}</span>
                {r.score.added > 0 && <span className={styles.added}>{newQuestions(r.score.added)} from here</span>}
              </Link>
            </li>
          ))}
        </ol>
      </section>
      {!leaked && <p className={styles.quiet}>No answer used another company's documents.</p>}
    </div>
  );
}

function Questions({ company, runs, run, title, open }: ViewProps & { open?: string }) {
  const kb = useKbClient();
  const get = useCallback(async (): Promise<Reply<EvalRun[]>> => {
    const reply = await kb.evalRun(run.id);
    return reply.ok ? { ok: true, data: [reply.data] } : reply;
  }, [kb, run.id]);
  const { list, failure, waiting, load } = useList(get, isRun, title);
  const loaded = list?.[0];
  const notLoaded = `The question${open ? "" : "s"} didn't load`;
  const status = useAnnouncement(failure ? `${notLoaded}. ${failure.why}` : list ? "" : `Loading the question${open ? "" : "s"}`);
  const place = { run: run === runs.at(-1) ? undefined : run.id };
  const usual = usualDay(loaded?.results ?? []);
  const wrong = run.summary.total - run.summary.passed;
  const every = evalsHref(company.id, { ...place, questions: true });
  // A question that isn't in this run opens the list.
  const result = loaded?.results.find((r) => r.id === open);
  if (result) {
    return (
      <div className={styles.page}>
        <Question key={result.id} result={result} titles={loaded?.clause_titles} usual={usual} older={run !== runs.at(-1)} back={every} title={title} />
      </div>
    );
  }
  const one = open && !loaded;
  return (
    <div className={styles.page}>
      <span role="status" className="cds--visually-hidden">{status}</span>
      <CarbonLink as={Link} className={styles.way} href={one ? every : evalsHref(company.id, place)}>{one ? "Every question" : "Back to the score"}</CarbonLink>
      <header className={styles.stack}>
        <h1 ref={title} tabIndex={-1} className={styles.title}>{one ? "One question" : "Every question"}</h1>
        <p className={answer.asOf}>{wrong ? `${wrong} of ${run.summary.total} went wrong` : `All ${run.summary.total} went right`}. {company.name}, run {longWhen(run.started)}.{usual && usual !== run.started.slice(0, 10) && ` Asked as of ${longDate(usual)}.`}</p>
      </header>
      {failure && <ListFailed company={company.id} back={evalsHref(company.id, { ...place, questions: true, question: open })} title={notLoaded} page={PAGE} failure={failure} waiting={waiting} onRetry={load} />}
      {!list && !failure && <SkeletonPlaceholder className={styles.held} aria-hidden data-loading />}
      {loaded && (
        <ol className={styles.questions}>
          {wrongFirst(loaded.results).map((r) => (
            <li key={r.id}>
              <Link className={styles.question} href={evalsHref(company.id, { ...place, question: r.id })}>
                <span className={answer.reading}>{r.question}</span>
                {r.as_of !== usual && <span className={styles.quiet}>As of {longDate(r.as_of)}</span>}
                {r.pass ? <span className={styles.quiet}>{happened(r)}</span> : <IconIndicator className={`${answer.status} ${styles.wrong}`} kind="failed" label={happened(r)} />}
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
