"use client";
/**
 * Takes the place of the question box, the date and Ask when there is nobody to answer
 * (docs/specs/s4b-2b-signing-in.md): the page opened signed out, the session ended on a
 * press, or the account is not on the list. It shows the question it holds, and the button
 * is a link to the page to sign in or out.
 */
import { Button, Tile } from "@carbon/react";
import { useEffect, useId, useRef } from "react";
import { asOfLabel } from "../answer/answer.ts";
import styles from "../answer/answer.module.scss";
import { CopyForHuman } from "../answer/CopyForHuman.tsx";
import { clearKept, keep } from "./kept.ts";
import { failureHandoff } from "./outcome.ts";
import { authHref, PANELS, type Stop } from "./signIn.ts";

type Props = {
  stop: Stop;
  /** The company's id: where signing in returns to, and which company's copy of the question is kept. */
  company: string;
  /**
   * The question the panel holds, with its date when one was picked: what is in the box now, which can be an
   * edit that was never asked, or the question that was sent when the box is empty.
   */
  held?: { question: string; date: string | null };
  today: string;
  /** What Canon said, for "Copy for a person". */
  why?: string;
  /** Whether it takes the focus, as it does when a press ended the session and took the box with it. A page that opens on it leaves the focus where it was. */
  focus?: boolean;
};

export function SignInPanel({ stop, company, held, today, why = "", focus }: Props) {
  const { title, text, action, keeps, note } = PANELS[stop];
  const ids = { title: useId(), text: useId(), note: useId() };
  const panel = useRef<HTMLDivElement>(null);

  // The press that got here took the box with it, and the focus too. Opening signed out moves nothing.
  useEffect(() => {
    if (stop !== "start" && focus) panel.current?.focus({ preventScroll: true });
  }, [stop]);

  function press() {
    if (!keeps) clearKept();
    else if (held) keep(company, held);
  }

  return (
    <Tile>
      {/* Focus lands on it, and its name and description are read once: no live region. */}
      <div
        ref={panel}
        className={`${styles.card} ${styles.result}`}
        role="group"
        aria-labelledby={ids.title}
        aria-describedby={ids.text}
        tabIndex={-1}
      >
        <div className={styles.head}>
          <h2 id={ids.title} className={styles.title}>{title}</h2>
          <p id={ids.text} className={styles.reading}>{text}</p>
        </div>
        {held && (
          <div>
            <p className={styles.label}>Your question</p>
            <p className={styles.reading}>{held.question}</p>
            {held.date && <p className={styles.asOf}>{asOfLabel(held.date, today)}</p>}
          </div>
        )}
        {/* Above the buttons, so it is read before the press it is about. */}
        {note && <p id={ids.note} className={styles.asOf}>{note}</p>}
        <div className={styles.actions}>
          <Button size="lg" href={authHref(stop, company)} onClick={press} aria-describedby={note ? ids.note : undefined}>
            {action}
          </Button>
          {held && (
            <CopyForHuman text={failureHandoff(held.question, held.date ?? today, why)} contents="the question, its date and what happened" />
          )}
        </div>
      </div>
    </Tile>
  );
}
