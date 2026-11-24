"use client";
/**
 * A company's recorded questions in read-only demo mode: six first, then all of
 * them. Picking one sends nothing: that is up to whoever shows the list.
 */
import { Button, ContainedList, ContainedListItem, InlineLoading } from "@carbon/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { KbClient } from "../../lib/kb/client.ts";
import type { DemoQuestion } from "../../lib/kb/types.ts";
import { useKbClient } from "../providers/KbClientProvider.tsx";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { loadDemoQuestions, questionNotes, type DemoQuestions } from "./demo.ts";
import styles from "./demo.module.scss";

type Props = {
  company: TenantOption;
  /** Every company in the header's list. */
  companies: readonly TenantOption[];
  /** True while no question can be picked. */
  disabled?: boolean;
  onPick: (question: DemoQuestion) => void;
};

export function DemoList({ company, companies, disabled = false, onPick }: Props) {
  const questions = useDemoQuestions();
  if (questions === "loading") return <InlineLoading className={styles.loading} description="Loading recorded questions" />;
  if (!questions) return null;
  if (questions.first.length === 0 && questions.rest.length === 0) {
    return <p className={styles.empty}>There are no recorded questions to show for {company.name}.</p>;
  }
  const otherCompanies = companies.filter(({ id }) => id !== company.id).map(({ name }) => name);
  return <QuestionList {...questions} otherCompanies={otherCompanies} disabled={disabled} onPick={onPick} />;
}

/** Null when they can't be shown. Only ever this company's: a late reply for another one is ignored. */
function useDemoQuestions(): DemoQuestions | "loading" | null {
  const kb = useKbClient();
  const [loaded, setLoaded] = useState<{ from: KbClient; questions: DemoQuestions | null } | null>(null);
  useEffect(() => {
    let left = false;
    loadDemoQuestions(kb).then((questions) => {
      if (!left) setLoaded({ from: kb, questions });
    });
    return () => {
      left = true;
    };
  }, [kb]);
  return loaded?.from === kb ? loaded.questions : "loading";
}

type QuestionListProps = DemoQuestions & Required<Pick<Props, "disabled" | "onPick">> & { otherCompanies: string[] };

function QuestionList({ first, rest, otherCompanies, disabled, onPick }: QuestionListProps) {
  const [showAll, setShowAll] = useState(false);
  const group = useRef<HTMLDivElement>(null);
  const all = [...first, ...rest];

  // "Show all" goes when it is pressed, so the focus moves to the first question it added.
  useEffect(() => {
    if (!showAll) return;
    const added = group.current?.querySelectorAll("button")[first.length];
    // The list can be taller than the screen, so giving it the focus must not scroll to its edge.
    if (added?.disabled) group.current?.focus({ preventScroll: true });
    else added?.focus();
  }, [showAll]);

  // A disabled button can't keep the focus, which would fall to the top of the page.
  useLayoutEffect(() => {
    const focused = document.activeElement;
    if (disabled && focused?.matches(":disabled") && group.current?.contains(focused)) {
      group.current.focus({ preventScroll: true });
    }
  }, [disabled]);

  return (
    <div ref={group} className={styles.group} role="group" aria-label="Recorded questions" tabIndex={-1}>
      <ContainedList className={styles.list} label="Pick a recorded question">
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
    </div>
  );
}
