"use client";
/**
 * The Review page (docs/specs/s5-review-list.md): what the company's documents leave open, in three steps. The reasons
 * with a count each, then one reason's questions, then one question with what the documents say. The number leads every
 * step. Each step is an address, so the browser's Back button goes one step back. Nothing here decides anything.
 */
import { ClickableTile, Link as CarbonLink, SkeletonPlaceholder, SkeletonText } from "@carbon/react";
import { ChevronRight } from "@carbon/icons-react";
import { Fragment, useLayoutEffect, useRef, type MouseEvent, type ReactNode, type RefObject } from "react";
import type { OpenQuestion } from "../../lib/kb/types.ts";
import { longDate } from "../answer/answer.ts";
import answer from "../answer/answer.module.scss";
import { useAnnouncement } from "../ask/RetryButton.tsx";
import { CONFLICT_READING, plainPress } from "../clause/clause.ts";
import { Evidence } from "../clause/Evidence.tsx";
import { useAskKeep } from "../providers/AskKeepProvider.tsx";
import { useKbClient } from "../providers/KbClientProvider.tsx";
import { EmptyState } from "../shell/EmptyState.tsx";
import { Link } from "../shell/link.ts";
import { SECTIONS } from "../shell/sections.ts";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { ListFailed, useList, useRules } from "../wiki/WikiPage.tsx";
import { countOfOpen, ownerOf, REASONS, reasonsOf, reviewHref, type Place, type Reason } from "./review.ts";
import styles from "./review.module.scss";

const SECTION = SECTIONS.find((s) => s.id === "review")!;
const LOADING = "Loading the open questions";
const NOT_LOADED = "The open questions didn't load";
const QUOTES_NOT_LOADED = "The quotes didn't load";

const isList = (data: unknown): data is OpenQuestion[] =>
  Array.isArray(data) && data.every((q) => typeof q?.id === "string" && typeof q.title === "string" && q.kind in REASONS && Array.isArray(q.sources) && Array.isArray(q.about));

/** Carbon hands `as` on to its own link, but the tile's types don't list it. */
const AS_LINK = { as: Link } as object;

type Title = RefObject<HTMLHeadingElement | null>;
/** What stands under a question to settle it. The app gives none until decisions can be saved (S6b). */
type Settle = { settle?: (question: OpenQuestion) => ReactNode };

export function ReviewPage({ company, reason, question, settle }: { company: TenantOption } & Place & Settle) {
  const kb = useKbClient();
  const { list, failure, waiting, load, title } = useList(kb.questions, isList);
  const status = useAnnouncement(failure ? `${NOT_LOADED}. ${failure.why}` : list ? "" : LOADING);
  if (list?.length === 0) return <EmptyState section={SECTION} tenantName={company.name} note={`Nothing is open for ${company.name}.`} />;
  if (list) return <Steps company={company} questions={list} title={title} reason={reason} question={question} settle={settle} />;

  return (
    <div className={styles.page}>
      <span role="status" className="cds--visually-hidden">{status}</span>
      <header className={styles.intro}>
        <h1 ref={title} tabIndex={-1} className={styles.title}>{SECTION.label}</h1>
        {!failure && <SkeletonText />}
      </header>
      {failure ? (
        <ListFailed company={company.id} back={reviewHref(company.id, { reason, question })} title={NOT_LOADED} page="Review" failure={failure} waiting={waiting} onRetry={load} />
      ) : (
        <div className={styles.cards} aria-hidden data-loading>
          <SkeletonPlaceholder className={styles.held} />
          <SkeletonPlaceholder className={styles.held} />
        </div>
      )}
    </div>
  );
}

function Steps({ company, questions, title, settle, ...place }: { company: TenantOption; questions: OpenQuestion[]; title: Title } & Place & Settle) {
  const reasons = reasonsOf(questions);
  const picked = questions.find((q) => q.id === place.question);
  const reason = reasons.find((r) => r.kind === (picked?.kind ?? place.reason));

  // What was pressed is gone, and the focus with it: on to the new step's title, or back to where the person came from.
  const page = useRef<HTMLDivElement>(null);
  const was = useRef({ reason: reason?.kind, question: picked?.id });
  useLayoutEffect(() => {
    const from = was.current;
    was.current = { reason: reason?.kind, question: picked?.id };
    if ((from.reason === reason?.kind && from.question === picked?.id) || document.activeElement !== document.body) return;
    const left = [from.question, from.reason].filter(Boolean).map((key) => page.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key!)}"]`)).find(Boolean);
    if (left) left.focus();
    else title.current?.focus({ preventScroll: true });
  }, [reason?.kind, picked?.id, title]);

  return (
    <div ref={page} className={styles.page}>
      {picked && reason ? (
        <Fragment key={picked.id}>
          <Question company={company.id} question={picked} reason={reason} title={title} />
          {settle?.(picked)}
        </Fragment>
      ) : reason ? (
        <Questions key={reason.kind} company={company.id} reason={reason} title={title} />
      ) : (
        <>
          <header className={styles.intro}>
            <h1 ref={title} tabIndex={-1} className={styles.title}>{SECTION.label}</h1>
            <p className={answer.asOf}>{countOfOpen(questions.length)} for {company.name}. Canon files one when the documents don't settle something.</p>
          </header>
          <ul className={styles.cards}>
            {reasons.map(({ kind, questions: held }) => (
              <li key={kind}>
                <ClickableTile {...AS_LINK} className={styles.card} href={reviewHref(company.id, { reason: kind })} data-key={kind}>
                  <span className={styles.number}>{held.length}</span>
                  <span className={styles.name}>{REASONS[kind].name}</span>
                  <span className={styles.small}>{REASONS[kind].means}</span>
                </ClickableTile>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** The top of steps two and three: the way back, then the number in the same place in both. A screen reader hears the number with the title. */
function Head({ back, backTo, number, of, said, title, name, line }: { back: string; backTo: string; number: number; of?: number; said: string; title: Title; name: string; line: string }) {
  return (
    <>
      <CarbonLink as={Link} className={styles.way} href={backTo}>{back}</CarbonLink>
      <header className={styles.intro}>
        <p className={styles.number} aria-hidden data-number>{number}{of !== undefined && <span className={styles.of}> of {of}</span>}</p>
        <h1 ref={title} tabIndex={-1} className={styles.title}>{name}<span className="cds--visually-hidden">, {said}</span></h1>
        <p className={answer.reading}>{line}</p>
      </header>
    </>
  );
}

function Questions({ company, reason: { kind, questions }, title }: { company: string; reason: Reason; title: Title }) {
  const { name, means } = REASONS[kind];
  return (
    <>
      <Head back="Back to all reasons" backTo={reviewHref(company)} number={questions.length} said={countOfOpen(questions.length)} title={title} name={name} line={means} />
      <ol className={styles.questions}>
        {questions.map((q, i) => (
          <li key={q.id}>
            <Link className={styles.question} href={reviewHref(company, { question: q.id })} data-key={q.id}>
              <span className={styles.nth} aria-hidden>{i + 1}</span>
              <span className={styles.words}>
                <span className={styles.name}>{q.title}</span>
                <span className={styles.meta}><span>Opened {longDate(q.opened)}</span> <span>{ownerOf(q)}</span></span>
              </span>
              <ChevronRight aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
    </>
  );
}

function Question({ company, question: q, reason: { kind, questions }, title }: { company: string; question: OpenQuestion; reason: Reason; title: Title }) {
  const { name } = REASONS[kind];
  const nth = questions.indexOf(q) + 1;
  const facts = <><Fact name="Why it's open">{name}</Fact><Fact name="Owner">{ownerOf(q)}</Fact><Fact name="Opened">{longDate(q.opened)}</Fact></>;
  return (
    <>
      <Head back={`Back to ${name}`} backTo={reviewHref(company, { reason: kind })} number={nth} of={questions.length} said={`question ${nth} of ${questions.length}`} title={title} name={q.title} line={q.note} />
      {kind === "conflict" ? <Disagreement company={company} question={q} facts={facts} title={title} /> : <><dl className={styles.facts}>{facts}</dl><Documents question={q} /></>}
    </>
  );
}

const Fact = ({ name, children }: { name: string; children: ReactNode }) => <div><dt className={answer.label}>{name}</dt><dd>{children}</dd></div>;

function Documents({ question: { sources } }: { question: OpenQuestion }) {
  if (!sources.length) return <p className={answer.title}>No document covers this</p>;
  return (
    <section>
      <h2 className={answer.title}>Where it comes from</h2>
      <ul className={styles.documents}>{sources.map(({ path, title }) => <li key={path}>{title}</li>)}</ul>
    </section>
  );
}

/** Both quotes and Canon's reading, from the rules in force: the one that names this conflict and is from the first document listed. */
function Disagreement({ company, question, facts, title }: { company: string; question: OpenQuestion; facts: ReactNode; title: Title }) {
  const keep = useAskKeep();
  const { rules, failure, waiting, load } = useRules(title);
  const status = useAnnouncement(failure ? `${QUOTES_NOT_LOADED}. ${failure.why}` : rules ? "" : "Loading the quotes");
  const conflicts = question.about.filter((page) => page.type === "conflict").map((page) => page.title);
  const sides = rules?.filter((rule) => rule.conflict && conflicts.includes(rule.conflict)) ?? [];
  const view = sides.find((rule) => rule.sources.some(({ path }) => path === question.sources[0]?.path)) ?? sides[0];
  const reading = view?.conflict_kind && CONFLICT_READING[view.conflict_kind];
  const here = reviewHref(company, { question: question.id });
  return (
    <>
      <span role="status" className="cds--visually-hidden">{status}</span>
      <dl className={styles.facts}>
        {facts}
        {reading && <Fact name="Canon's reading">{reading.tag}. {reading.means}</Fact>}
        {!rules && !failure && <Fact name="Canon's reading"><SkeletonText paragraph lineCount={3} /></Fact>}
      </dl>
      {view ? (
        <div
          className={styles.quotes}
          onClickCapture={(e: MouseEvent<HTMLElement>) => (e.target as Element).closest("a") && plainPress(e) && (keep.from = { label: "Back to the question", href: here })}
        >
          <Evidence view={view} company={company} />
        </div>
      ) : (
        <>
          <Documents question={question} />
          {failure && <ListFailed company={company} back={here} title={QUOTES_NOT_LOADED} page="Review" failure={failure} waiting={waiting} onRetry={load} />}
          {!rules && !failure && <SkeletonPlaceholder className={styles.held} aria-hidden data-loading />}
        </>
      )}
    </>
  );
}
