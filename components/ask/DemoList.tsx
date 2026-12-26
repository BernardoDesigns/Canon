"use client";
/**
 * A company's suggested questions in read-only demo mode: six first, then all of
 * them, or why they didn't load. Picking one sends nothing: that is up to whoever
 * shows the list. How loading ends is announced, and doesn't move the focus, unless
 * "Load questions again" has it and goes because they loaded.
 */
import { Button, ContainedList, ContainedListItem, InlineLoading, InlineNotification } from "@carbon/react";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { KbClient } from "../../lib/kb/client.ts";
import type { DemoQuestion } from "../../lib/kb/types.ts";
import answerStyles from "../answer/answer.module.scss";
import { useKbClient } from "../providers/KbClientProvider.tsx";
import { nameInside, OWN_COMPANY } from "../shell/sections.ts";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { isSame, loadDemoQuestions, questionNotes, type Dated, type DemoFailure, type DemoQuestions, type LoadedQuestions } from "./demo.ts";
import styles from "./demo.module.scss";
import { RELOAD, RetryButton, useAnnouncement } from "./RetryButton.tsx";

const NOT_LOADED = "The questions didn't load";
const noneToShow = (company: string) => `There are no suggested questions to show for ${company}.`;
/** After the list's own announcement, so that why they didn't load is heard before how long to wait. */
const BUTTON_ANNOUNCED_AFTER_MS = 200;

type Props = {
  company: TenantOption;
  /** Every company in the header's list. */
  companies: readonly TenantOption[];
  /** True while no question can be picked. */
  disabled?: boolean;
  onPick: (question: DemoQuestion) => void;
  /** Loaded by the page, so that a list that goes and comes back isn't loaded again. */
  list: ReturnType<typeof useDemoQuestions>;
  /** The question whose answer the person has just come back from: it gets the focus. */
  returnTo?: Dated | null;
};

export function DemoList({ company, companies, disabled = false, onPick, list, returnTo = null }: Props) {
  const { questions, failure, loading, loadAgain } = list;
  const group = useRef<HTMLDivElement>(null);
  const isEmpty = questions?.first.length === 0 && questions.rest.length === 0;
  let message = "";
  if (failure) message = `${NOT_LOADED}. ${failure.why}`;
  else if (isEmpty) message = noneToShow(nameInside(company));
  else if (questions) message = "The suggested questions are here.";
  const status = useAnnouncement(loading ? "" : message, { emptyAtOnce: true });

  // "Load questions again" goes when they load, and would take the focus with it.
  const buttonHadFocus = useRef(false);
  useLayoutEffect(() => {
    if (buttonHadFocus.current) group.current?.focus({ preventScroll: true });
    buttonHadFocus.current = false;
  }, [failure]);

  return (
    <div ref={group} className={styles.group} role="group" aria-label="Suggested questions" tabIndex={-1}>
      <span role="status" className="cds--visually-hidden">
        {status}
      </span>
      {!questions && !failure && <InlineLoading className={styles.loading} description="Loading suggested questions" />}
      {failure && <FailedList failure={failure} waiting={loading} onLoadAgain={loadAgain} buttonHadFocus={buttonHadFocus} />}
      {isEmpty && <p className={styles.empty}>{noneToShow(nameInside(company))}</p>}
      {questions && !isEmpty && (
        <QuestionList
          {...questions}
          group={group}
          otherCompanies={companies.filter(({ id }) => id !== company.id && id !== OWN_COMPANY).map(({ name }) => name)}
          disabled={disabled}
          onPick={onPick}
          returnTo={returnTo}
        />
      )}
    </div>
  );
}

/**
 * Neither the questions nor a failure until something has come back. A failure is kept
 * while they load again. Only ever this company's: a late reply for another one is ignored.
 */
export function useDemoQuestions() {
  const kb = useKbClient();
  const [attempt, setAttempt] = useState(0);
  const [latest, setLatest] = useState<{ from: KbClient; attempt: number; loaded: LoadedQuestions } | null>(null);
  useEffect(() => {
    let left = false;
    loadDemoQuestions(kb).then((loaded) => {
      if (!left) setLatest({ from: kb, attempt, loaded });
    });
    return () => {
      left = true;
    };
  }, [kb, attempt]);
  const current = latest?.from === kb ? latest : null;
  const loaded = current?.loaded;
  return {
    questions: loaded && !loaded.failure ? loaded : null,
    failure: loaded?.failure,
    loading: current?.attempt !== attempt,
    loadAgain: () => setAttempt((n) => n + 1),
  };
}

type FailedListProps = {
  failure: DemoFailure;
  waiting: boolean;
  onLoadAgain: () => void;
  /** Set when this goes: whether the focus went with it. */
  buttonHadFocus: RefObject<boolean>;
};

function FailedList({ failure, waiting, onLoadAgain, buttonHadFocus }: FailedListProps) {
  const part = useRef<HTMLDivElement>(null);
  // A layout cleanup, because it runs while the button is still on the page.
  useLayoutEffect(() => {
    return () => {
      buttonHadFocus.current = part.current?.contains(document.activeElement) ?? false;
    };
  }, []);
  return (
    <div ref={part} className={styles.failed}>
      {/* The list's own status region announces it, so this one stays quiet. */}
      <InlineNotification
        className={answerStyles.marker}
        kind={failure.waitSeconds > 0 ? "warning" : "error"}
        aria-live="off"
        lowContrast
        hideCloseButton
        title={NOT_LOADED}
        subtitle={failure.why}
      />
      {/* One button for both, so that it keeps the focus when loading again finds the demo has ended. */}
      <RetryButton
        failure={failure}
        waiting={waiting}
        announceAfterMs={BUTTON_ANNOUNCED_AFTER_MS}
        {...(failure.ended
          ? { onRetry: () => window.location.reload(), action: RELOAD, acting: RELOAD }
          : { onRetry: onLoadAgain, action: "Load questions again", acting: "Loading questions again" })}
      />
    </div>
  );
}

type QuestionListProps = Omit<DemoQuestions, "failure"> &
  Required<Pick<Props, "disabled" | "onPick" | "returnTo">> & { group: RefObject<HTMLDivElement | null>; otherCompanies: string[] };

function QuestionList({ first, rest, group, otherCompanies, disabled, onPick, returnTo }: QuestionListProps) {
  const [showAll, setShowAll] = useState(false);
  const all = [...first, ...rest];

  /** Which question gets the focus when all of them show. */
  const focusOn = useRef(first.length);

  function focusQuestion(at: number) {
    const question = group.current?.querySelectorAll("button")[at];
    // The list can be taller than the screen, so giving it the focus must not scroll to its edge.
    if (!question || question.disabled) group.current?.focus({ preventScroll: true });
    else {
      question.focus();
      // Going back, the browser puts the page's old scroll back a moment after this, which can leave the question off the screen.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => document.activeElement === question && question.scrollIntoView({ block: "nearest" })),
      );
    }
  }

  // "Show all" goes when it is pressed, so the focus moves to the first question it added.
  useEffect(() => {
    if (showAll) focusQuestion(focusOn.current);
  }, [showAll]);

  // The question picked can be one that only "Show all" shows, when the list was put up again meanwhile.
  useEffect(() => {
    if (!returnTo) return;
    const at = all.findIndex((question) => isSame(question, returnTo));
    if (at >= first.length && !showAll) {
      focusOn.current = at;
      setShowAll(true);
    } else focusQuestion(at);
  }, [returnTo]);

  // A disabled button can't keep the focus, which would fall to the top of the page.
  useLayoutEffect(() => {
    const focused = document.activeElement;
    if (disabled && focused?.matches(":disabled") && group.current?.contains(focused)) {
      group.current.focus({ preventScroll: true });
    }
  }, [disabled]);

  return (
    <>
      <ContainedList className={styles.list} label="Pick a suggested question">
        {(showAll ? all : first).map((question) => (
          <ContainedListItem
            key={`${question.as_of} ${question.question}`}
            disabled={disabled}
            onClick={() => onPick(question)}
          >
            {question.question}
            {questionNotes(question, all, otherCompanies).map((note) => (
              <span key={note} className={styles.note}>{note}</span>
            ))}
          </ContainedListItem>
        ))}
      </ContainedList>
      {!showAll && rest.length > 0 && (
        <Button kind="ghost" size="lg" onClick={() => setShowAll(true)}>
          Show all
        </Button>
      )}
    </>
  );
}
