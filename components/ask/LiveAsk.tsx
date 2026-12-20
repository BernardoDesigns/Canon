"use client";
/**
 * The live Ask page (docs/specs/s4b-2a-live-asking.md): a question box, a date and Ask, then
 * the answer card or why there isn't one. Nobody signed in, a session that ended, or an account
 * off the list gets a panel to sign in instead of the box (docs/specs/s4b-2b-signing-in.md).
 * The daily limit is said at the box, above a disabled Ask, and a reply Canon can't be asked
 * again after offers "Reload page" (docs/specs/s4b-2b-limits-and-failures.md). Data comes only
 * through the KbClient provider. Leaving for another page of the company keeps what is typed and
 * what was asked, above the page, and coming back finds it as it was (docs/specs/s4b-3-leaving.md).
 * A reload clears them; only "Sign in" and "Reload page" keep the question through one.
 */
import { Button, DatePicker, DatePickerInput, InlineLoading, TextArea } from "@carbon/react";
import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { longDate } from "../answer/answer.ts";
import answer from "../answer/answer.module.scss";
import { CopyForHuman } from "../answer/CopyForHuman.tsx";
import { useRouter } from "next/navigation.js";
import { useAskKeep } from "../providers/AskKeepProvider.tsx";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { AskOutcome } from "./AskOutcome.tsx";
import styles from "./live.module.scss";
import {
  ASK_AGAIN_NOW,
  answerName,
  ASKING,
  BACK_UNDER,
  BAD_DATE,
  COUNT_FROM,
  countOf,
  countText,
  dayOf,
  FOCUS_SETTLES_MS,
  MAX_QUESTION,
  OVER_LIMIT,
  overText,
  STILL_WORKING,
  STILL_WORKING_MS,
  UNCHANGED,
} from "./live.ts";
import { keep as keepThroughReload, takeKept } from "./kept.ts";
import { LimitNotice } from "./LimitNotice.tsx";
import { failureHandoff, limitLifted, limitMessage, serverNow } from "./outcome.ts";
import { useAnnouncement, useReached, useSecondsLeft, useWatched } from "./RetryButton.tsx";
import type { Stop } from "./signIn.ts";
import { SignInPanel } from "./SignInPanel.tsx";
import { useArrival } from "./useArrival.ts";
import { useAsk } from "./useAsk.ts";

type Props = {
  company: TenantOption;
  /** YYYY-MM-DD, in UTC: the day the server answers as of when no date is sent. */
  today: string;
  /** Stories shorten it. */
  stillWorkingAfterMs?: number;
  /** False when nobody is signed in: the page opens on a panel to sign in and shows no box. */
  signedIn: boolean;
  /** What "Reload page" does after the question is kept. Stories replace it, since they can't reload. */
  reload?: () => void;
  /**
   * When the server made the page's props. The browser's Back brings a cached page back with old ones, and a refresh
   * makes new ones: the page asks for them when it opens with the render it was left with, and follows them.
   */
  renderedAt?: number;
  /** What asks the server for the page again. Stories replace it, since they have no app router. */
  refresh?: () => void;
};

/** "2026-01-10" as the date field reads it. */
const fieldDay = (day: string) => `${day.slice(5, 7)}/${day.slice(8)}/${day.slice(0, 4)}`;

const bandOf = (count: number) => (count > MAX_QUESTION ? "over" : count >= COUNT_FROM ? "near" : "none");

export function LiveAsk({ company, today: loadedOn, stillWorkingAfterMs = STILL_WORKING_MS, signedIn, reload = () => window.location.reload(), renderedAt, refresh }: Props) {
  const keep = useAskKeep();
  const router = useRouter();
  const { asked, ask, askAgain } = useAsk(undefined, keep);
  const arrival = useArrival();
  // Back from another page: what was in the box and the date field is there, sent or not.
  const [value, setValue] = useState(keep.draft?.value ?? "");
  const [date, setDate] = useState<string | null>(keep.draft?.date ?? null);
  const [sent, setSent] = useState(keep.draft?.sent ?? null);
  // What the person has been shown already is there again without being announced again.
  const [shown] = useState(() => (keep.seen && keep.seen === asked?.outcome ? keep.seen : null));
  const quiet = Boolean(shown) && shown === asked?.outcome;
  // Opened with the render the page was left with, which Back takes from the cache: its props may be old until a refresh.
  const stale = useRef(renderedAt !== undefined && renderedAt === keep.renderedAt && keep.draft !== null);
  /** The newest UTC day the page has seen the limit lift on, so that "today" follows it from then on. */
  const rolledTo = useRef(loadedOn);
  const askButton = useRef<HTMLButtonElement>(null);
  const [stillWorking, setStillWorking] = useState(false);
  const [said, say] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const pressing = useRef(false);
  /** What was typed in the date field, which the picker clears when it can't read it. */
  const typedDate = useRef("");
  const [badDate, setBadDate] = useState(false);
  /** The day in the date field, as it reads there, from a day kept through signing in until the person changes it. */
  const [keptDate, setKeptDate] = useState(keep.draft?.date ? fieldDay(keep.draft.date) : undefined);
  const ids = { question: useId(), date: useId(), count: useId(), hint: useId(), limit: useId() };

  const waiting = Boolean(asked?.waiting);
  const failure = asked?.outcome?.failure;
  // After too many requests, Ask can't get around the wait.
  // A failure with no wait has none to count, which a clock set back from when it happened must not make one.
  const waitLeft = useSecondsLeft(failure?.waitSeconds ? failure.at + failure.waitSeconds * 1000 : 0);
  const count = countOf(value);
  const over = count > MAX_QUESTION;
  const unchanged = Boolean(asked?.outcome?.answer) && sent?.value === value && sent.date === date;
  // The daily limit holds until the next UTC day starts, which the failure says.
  // It lifts when the device's clock reaches `liftsAt`, which a wrong clock puts away from the midnight the message names.
  // Or when the wait has passed on the browser's timer, so that a clock corrected meanwhile doesn't hold it back.
  const reachedNow = useReached(() => !failure || limitLifted(failure));
  // Once lifted it stays lifted for that failure, whatever the clock does after.
  const liftedFailure = useRef<unknown>(null);
  if (failure && reachedNow) liftedFailure.current = failure;
  const limitReached = reachedNow || (Boolean(failure) && liftedFailure.current === failure);
  const limited = Boolean(failure?.resetsAt) && !limitReached;
  // When the limit lifts, "today" is the new UTC day, whether the page waited or the tab slept. Never back, and never
  // earlier than the day the limit lifts on: the server's time is the device's less the clock's error as the reply showed it.
  if (failure?.resetsAt && limitReached) {
    const day = new Date(Math.max(serverNow(failure), failure.resetsAt)).toISOString().slice(0, 10);
    if (day > rolledTo.current) rolledTo.current = day;
  }
  const today = rolledTo.current > loadedOn ? rolledTo.current : loadedOn;
  const wasLimited = useRef(false);
  /** Whether the focus is on "Copy for a person", which goes when the limit lifts. */
  const onCopy = useRef(false);
  // What the message says now, which "Copy for a person" copies too: "tomorrow" goes when the reader's own day turns, by
  // the server's time, so a wrong clock doesn't move it.
  const [limitTitle, limitRest] = limited && failure?.resetsAt ? limitMessage(failure.resetsAt, serverNow(failure)) : ["", ""];
  useWatched(() => (limited && failure?.resetsAt ? limitMessage(failure.resetsAt, serverNow(failure)).join(" ") : ""));
  const blocked = waiting || waitLeft > 0 || !value.trim() || over || unchanged || badDate || limited;
  const status = useAnnouncement(said);
  // What Canon said stays said when the page is back, whatever was true on the way: a session that ended is still asked to sign in.
  const stop: Stop | null = failure?.signIn ?? (signedIn ? null : "start");
  // What is in the box now, or the question that was sent when the box is empty. A date field holding text that
  // can't be read gives the date the question was last sent with, which is today when it was sent with none. A
  // field emptied on purpose is not that: it means today.
  const lastAsked = asked?.input;
  const heldDate = badDate ? (lastAsked?.as_of ?? null) : date;
  const held = value.trim() ? { question: value, date: heldDate } : lastAsked && { question: lastAsked.question, date: lastAsked.as_of ?? null };

  // Leaving the page keeps the box, the date and what was sent; the reply goes on arriving above the page. With the
  // panel in place of the box it keeps what the panel holds, as "Sign in" does.
  const leaving = useRef({ value, date: heldDate, sent });
  leaving.current = stop && held ? { value: held.question, date: held.date, sent } : { value, date: heldDate, sent };
  useEffect(() => () => void (keep.draft = leaving.current), [keep]);
  // The browser's Back brings the page back with the values it had: it asks for the server's, and follows them when they
  // come. A session that ended is dropped only when the server says it is signed in; typing after coming back stays.
  // Props from a server render the page hasn't had yet are the server's own. The same render as when the page was left is
  // the cache's. A refresh remounts the page under the shell, so what it has seen is kept above it, not here.
  const opening = useRef(true);
  useEffect(() => {
    const fresh = renderedAt !== keep.renderedAt;
    keep.renderedAt = renderedAt;
    if (fresh) {
      stale.current = false;
      if (keep.reopen(signedIn)) setSent(null);
    } else if (opening.current && keep.draft && renderedAt !== undefined) {
      (refresh ?? (() => router.refresh()))();
    }
    opening.current = false;
  }, [renderedAt, signedIn]);
  // Seen once it is on the page: not while the panel to sign in hides it, and not while the props may be old, since
  // the server may yet say the panel is what shows.
  useEffect(() => {
    if (asked?.outcome && !stale.current && (!stop || failure?.signIn)) keep.seen = asked.outcome;
  }, [keep, asked?.outcome, stop, renderedAt]);

  // Back from signing in: what was kept is in its fields, with the focus in the box, and never sent.
  useEffect(() => {
    if (!signedIn) return;
    const kept = takeKept(company.id);
    if (!kept) return;
    setValue(kept.question);
    setDate(kept.date);
    setKeptDate(kept.date ? fieldDay(kept.date) : undefined);
    box.current?.focus();
  }, [signedIn, company.id]);

  // Counted from when the question was sent, which can be before the page came back.
  const sentAt = asked?.at ?? 0;
  useEffect(() => {
    if (!waiting) pressing.current = false;
    const left = stillWorkingAfterMs - (performance.now() - sentAt);
    // Already past when the page came back: it says so, and doesn't announce it as news.
    setStillWorking(waiting && left <= 0);
    if (!waiting || left <= 0) return;
    const timer = setTimeout(() => {
      setStillWorking(true);
      say(STILL_WORKING);
    }, left);
    return () => clearTimeout(timer);
  }, [waiting, sentAt, stillWorkingAfterMs]);

  // The limit has no card to take the focus, so nothing waits for one. Its message is announced by its own alert.
  useEffect(() => {
    if (!failure?.resetsAt) return;
    arrival.settle();
    say("");
  }, [failure]);

  useEffect(() => {
    if (wasLimited.current && !limited) {
      say(ASK_AGAIN_NOW);
      // The button that went took the focus with it: Ask is where it goes. Focus anywhere else stays.
      if (onCopy.current && document.activeElement === document.body) askButton.current?.focus();
      onCopy.current = false;
    }
    wasLimited.current = limited;
  }, [limited]);

  // The question stays in the box, selected, so the next one can be typed over it.
  // Not over what was there when the page came back: an edit kept beside the answer stays where its cursor was left.
  const outcomeOnOpening = useRef(asked?.outcome);
  useEffect(() => {
    if (asked?.outcome?.answer && asked.outcome !== outcomeOnOpening.current) box.current?.setSelectionRange(0, box.current.value.length);
  }, [asked?.outcome]);

  function change(next: string) {
    const [before, after] = [bandOf(countOf(value)), bandOf(countOf(next))];
    setValue(next);
    if (before === after) return;
    // Said when the band changes, so the count isn't read on every keystroke.
    if (before === "over") say(BACK_UNDER);
    else say(after === "over" ? overText(countOf(next)) : after === "near" ? countText(countOf(next)) : "");
  }

  function press() {
    if (over) box.current?.focus();
    if (blocked || pressing.current) return;
    pressing.current = true;
    arrival.sent();
    setSent({ value, date, today });
    say(ASKING);
    ask({ question: value, ...(date ? { as_of: date } : {}) });
  }

  function arrive(result: HTMLDivElement) {
    // Not named while the props may be old: the page may be about to show the panel, and then comes back to be named.
    if (quiet || stale.current) return;
    const moved = arrival.arrive(result);
    // The reader is elsewhere, so the answer is named where they are.
    say(!moved && asked?.outcome?.answer ? answerName(asked.input.question) : "");
  }

  const intro = (
    <header className={styles.intro}>
      <h1 className={styles.title}>Ask</h1>
      <p className={styles.lead}>Ask {company.name} a question. Every answer quotes the policy it comes from.</p>
    </header>
  );
  if (stop) {
    return (
      <div className={styles.page}>
        {intro}
        <SignInPanel
          stop={stop}
          company={company.id}
          held={held}
          today={today}
          why={failure?.why}
          quiet={quiet}
        />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {intro}
      <div className={styles.form}>
        <TextArea
          ref={box}
          id={ids.question}
          labelText="Your question"
          rows={4}
          value={value}
          readOnly={waiting}
          className={over ? styles.overBox : undefined}
          aria-describedby={count >= COUNT_FROM ? ids.count : undefined}
          onChange={(e: ChangeEvent<HTMLTextAreaElement>) => change(e.target.value)}
        />
        {/* Its space is held, so the count appearing moves nothing. It isn't a live region. */}
        <p id={ids.count} className={`${styles.meta} ${styles.count} ${over ? styles.over : ""}`}>
          {over ? overText(count) : count >= COUNT_FROM ? countText(count) : null}
        </p>
        {/* Carbon's date field sends Tab into its calendar, and with no day picked it can't get the focus
            there, so the keyboard is trapped. Tab is left to the browser. A day is typed, or picked by mouse. */}
        <div className={styles.date} onKeyDownCapture={(e) => e.key === "Tab" && e.stopPropagation()}>
          <DatePicker
            datePickerType="single"
            dateFormat="m/d/Y"
            readOnly={waiting}
            value={keptDate}
            onChange={(picked: Date[]) => {
              setDate(picked[0] ? dayOf(picked[0]) : null);
              // Carbon builds the picker again each time the box turns read-only, from this value: it follows the day
              // in use, or it would put the kept day back. With no day kept it stays unset, as it always was.
              setKeptDate((kept) => (kept && picked[0] ? fieldDay(dayOf(picked[0])) : undefined));
              // Text that was typed and then cleared wasn't read: say so, and don't ask as of today.
              setBadDate(!picked[0] && typedDate.current.trim() !== "");
            }}
          >
            <DatePickerInput
              id={ids.date}
              labelText="Date"
              helperText="Type it as mm/dd/yyyy, or pick a day."
              placeholder={`Today, ${longDate(today)} (UTC)`}
              invalid={badDate}
              invalidText={BAD_DATE}
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                typedDate.current = e.target.value;
                setBadDate(false);
              }}
            />
          </DatePicker>
        </div>
        {limited && <LimitNotice id={ids.limit} title={limitTitle} rest={limitRest} alertAfterMs={FOCUS_SETTLES_MS} quiet={quiet} />}
        <div
          className={answer.actions}
          onFocus={(e) => (onCopy.current = (e.target as Element) !== askButton.current)}
          onBlur={(e) => e.relatedTarget && (onCopy.current = false)}
        >
          {/* Not the disabled attribute: that would drop the keyboard's place on the page. */}
          <Button
            ref={askButton}
            size="lg"
            className={blocked ? `cds--btn--disabled ${answer.disabled}` : undefined}
            aria-disabled={blocked}
            aria-describedby={limited ? ids.limit : unchanged ? ids.hint : badDate ? `${ids.date}-error-msg` : undefined}
            onClick={press}
          >
            Ask
          </Button>
          {(over || limited) && (
            <CopyForHuman
              text={
                over || !failure
                  ? failureHandoff(value, date ?? today, OVER_LIMIT)
                  : failureHandoff(held?.question ?? value, held?.date ?? today, `${limitTitle} ${limitRest}`)
              }
              contents="the question, its date and what happened"
            />
          )}
        </div>
        <p id={ids.hint} className={styles.meta}>
          {unchanged ? UNCHANGED : null}
        </p>
        {/* Carbon's own spinner, but not its live region: the one announcement is the status below. */}
        {waiting && (
          <InlineLoading
            className={stillWorking ? styles.stillWorking : undefined}
            aria-live="off"
            description={stillWorking ? STILL_WORKING : ASKING}
          />
        )}
        <div role="status" className="cds--visually-hidden">
          {status}
        </div>
      </div>
      <AskOutcome
        asked={asked}
        askAgain={askAgain}
        // What is on the page keeps the day it was asked on.
        today={sent?.today ?? today}
        quiet={quiet}
        onArrive={arrive}
        onLimit={() => askButton.current?.focus()}
        onReload={() => {
          // Kept the way signing in keeps it: back in the box and the date field after the reload, and not sent.
          if (held) keepThroughReload(company.id, held);
          reload();
        }}
        alertAfterMs={FOCUS_SETTLES_MS}
      />
    </div>
  );
}
