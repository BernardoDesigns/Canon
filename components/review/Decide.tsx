"use client";
/**
 * Settling one open question (docs/specs/s6a-decide.md): which source is right, an answer in the person's own words, or
 * closing it without one. What was typed stays until it is saved. It never suggests a choice, and it never saves by itself.
 */
import { Button, InlineNotification, RadioButton, RadioButtonGroup, TextArea } from "@carbon/react";
import { useEffect, useRef, useState } from "react";
import type { Result } from "../../lib/kb/client.ts";
import type { OpenQuestion } from "../../lib/kb/types.ts";
import { longDate } from "../answer/answer.ts";
import answer from "../answer/answer.module.scss";
import { canonSaidNo, failureOf } from "../ask/outcome.ts";
import { useAnnouncement } from "../ask/RetryButton.tsx";
import { choicesOf, decidedOf, draftOf, EMPTY, problemsOf, saidOf, type Decided, type Draft, type Problems, type Settled } from "./decide.ts";
import styles from "./review.module.scss";

/** `closed` shows a decision without a way to change it. `onSave` keeps the decision, and hands it back as `settled` once it is kept. */
type Props = { question: OpenQuestion; settled?: Settled; closed?: boolean; onSave: (decided: Decided) => Promise<Result<unknown>> };

export function Decide({ question, settled, closed, onSave }: Props) {
  const [changing, setChanging] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [problems, setProblems] = useState<Problems>({});
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState<{ title: string; why: string } | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const status = useAnnouncement(saving ? "Saving your decision" : "");

  // The button that was pressed goes with the form, or with the decision, so the focus goes to what took its place.
  const showsForm = !settled || changing;
  const shown = useRef(showsForm);
  useEffect(() => {
    if (shown.current !== showsForm) title.current?.focus();
    shown.current = showsForm;
  }, [showsForm]);
  // The first field that has to change takes the focus, and a screen reader hears what is wrong with it.
  useEffect(() => {
    if (Object.keys(problems).length) form.current?.querySelector<HTMLElement>("[data-invalid] input, textarea[aria-invalid='true']")?.focus();
  }, [problems]);

  const change = (next: Partial<Draft>) => {
    setDraft((was) => ({ ...was, ...next }));
    setProblems({});
  };
  const save = async () => {
    if (saving) return;
    const found = problemsOf(draft);
    setProblems(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    setFailed(null);
    // A lost connection rejects. Every other failure is a result.
    const reply = await onSave(decidedOf(draft)).catch(() => null);
    setSaving(false);
    if (!reply?.ok) {
      const { why } = failureOf(reply, Date.now());
      return setFailed(canonSaidNo(reply) ? { title: "Your decision wasn't saved", why } : { title: "Your decision may not have been saved", why: `${why} You can save it again: the same decision twice counts once.` });
    }
    setChanging(false);
  };

  if (settled && !changing) {
    return (
      <section className={styles.decide}>
        <h2 ref={title} tabIndex={-1} className={`${answer.title} ${styles.focused}`}>Settled</h2>
        <p className={answer.reading}>{saidOf(settled, question)}</p>
        <dl className={styles.facts}>
          {settled.why && <div><dt className={answer.label}>Why</dt><dd>{settled.why}</dd></div>}
          <div><dt className={answer.label}>Decided by</dt><dd>{settled.by}</dd></div>
          <div><dt className={answer.label}>Decided</dt><dd>{longDate(settled.at.slice(0, 10))}</dd></div>
        </dl>
        {!closed && <Button kind="tertiary" onClick={() => { setDraft(draftOf(settled)); setChanging(true); }}>Change the decision</Button>}
      </section>
    );
  }

  return (
    <form ref={form} className={styles.decide} noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <span role="status" className="cds--visually-hidden">{status}</span>
      <h2 ref={title} tabIndex={-1} className={`${answer.title} ${styles.focused}`}>Settle it</h2>
      <RadioButtonGroup
        name={`settle-${question.id}`}
        legendText="What settles it?"
        orientation="vertical"
        valueSelected={draft.pick}
        readOnly={saving}
        invalid={Boolean(problems.pick)}
        invalidText={problems.pick}
        onChange={(pick) => change({ pick: String(pick) })}
      >
        {choicesOf(question).map(({ value, label }) => <RadioButton key={value} id={`settle-${question.id}-${value}`} value={value} labelText={label} />)}
      </RadioButtonGroup>
      {draft.pick === "answer" && (
        <TextArea id={`answer-${question.id}`} labelText="The answer" helperText="Kept word for word." rows={3} value={draft.answer} readOnly={saving} invalid={Boolean(problems.answer)} invalidText={problems.answer} onChange={(e) => change({ answer: e.target.value })} />
      )}
      {draft.pick && (
        <TextArea id={`why-${question.id}`} labelText={draft.pick === "close" ? "Why it can be closed" : "Why (optional)"} rows={2} value={draft.why} readOnly={saving} invalid={Boolean(problems.why)} invalidText={problems.why} onChange={(e) => change({ why: e.target.value })} />
      )}
      {failed && <InlineNotification className={styles.notice} kind="error" role="alert" lowContrast hideCloseButton title={failed.title} subtitle={failed.why} />}
      <div className={styles.actions}>
        {/* Not the disabled attribute while it saves: that would drop the keyboard's place on the page. */}
        <Button type="submit" aria-disabled={saving}>{saving ? "Saving" : "Save the decision"}</Button>
        {settled && <Button kind="ghost" onClick={() => { setChanging(false); setProblems({}); setFailed(null); }}>Cancel</Button>}
      </div>
    </form>
  );
}
