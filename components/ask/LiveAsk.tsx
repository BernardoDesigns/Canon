"use client";
/**
 * The live Ask page (docs/specs/s4b-2a-live-asking.md): a question box, a date and Ask, then
 * why there isn't an answer, or the answer as a step of its own (docs/specs/ask-two-steps.md).
 * Nobody signed in, a session that ended, or an account off the list gets a panel to sign in instead of the box (docs/specs/s4b-2b-signing-in.md).
 * The daily limit is said at the box, above a disabled Ask, and a reply Canon can't be asked
 * again after offers "Reload page" (docs/specs/s4b-2b-limits-and-failures.md). Data comes only
 * through the KbClient provider. Leaving for another page of the company keeps what is typed and
 * what was asked, above the page, and coming back finds it as it was (docs/specs/s4b-3-leaving.md).
 * A reload clears them; only "Sign in" and "Reload page" keep the question through one.
 */
import { Button, DatePicker, DatePickerInput, InlineLoading, TextArea } from "@carbon/react";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type ChangeEvent, type KeyboardEvent, type ReactNode } from "react";
import type { AskInput } from "../../lib/kb/types.ts";
import { longDate } from "../answer/answer.ts";
import answer from "../answer/answer.module.scss";
import { CopyForHuman } from "../answer/CopyForHuman.tsx";
import { useQuoteLinks } from "../clause/useQuoteLinks.ts";
import { unreadLine } from "../documents/empty.ts";
import { useDocuments } from "../documents/NeedsDocuments.tsx";
import { useAskKeep } from "../providers/AskKeepProvider.tsx";
import { signedInNow } from "../providers/sessionCheck.ts";
import { OWN_COMPANY, sectionHref } from "../shell/sections.ts";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { AnswerStep } from "./AnswerStep.tsx";
import { AskOutcome } from "./AskOutcome.tsx";
import styles from "./live.module.scss";
import {
  ASK_AGAIN_NOW,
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
} from "./live.ts";
import { keep as keepThroughReload, takeKept } from "./kept.ts";
import { LimitNotice } from "./LimitNotice.tsx";
import { failureHandoff, limitLifted, limitMessage, serverNow, type FailureOf } from "./outcome.ts";
import { useAnnouncement, useReached, useSecondsLeft, useWatched } from "./RetryButton.tsx";
import { newest, serverDay } from "./serverRender.ts";
import { PANELS, type Stop } from "./signIn.ts";
import { SignInPanel } from "./SignInPanel.tsx";
import { Suggestions } from "./Suggestions.tsx";
import steps from "./steps.module.scss";
import { useAnswerStep } from "./useAnswerStep.ts";
import { useArrival } from "./useArrival.ts";
import { useAsk } from "./useAsk.ts";
import { Watching } from "./Watching.tsx";
import { isNews, stepText } from "./watch.ts";

/** A question whose answer was recorded earlier. */
type Recorded = Required<Pick<AskInput, "question" | "as_of">> & { recorded_at: string };
/** What the page is when anyone can ask, with nobody signed in. */
export type OpenToAll = {
  lead: string;
  /** Under the box: where a question goes. */
  hint: string;
  failureFor: FailureOf;
  /** Questions to try. */
  tries: readonly string[];
  /** In place of those while no question can be asked: the recorded ones. `returnTo` gets the focus. */
  recorded: (list: { disabled: boolean; onPick: (picked: Recorded) => void; returnTo: Recorded | null }) => ReactNode;
  /** Under a recorded answer. */
  note: (picked: Recorded, today: string) => ReactNode;
  /** At the end of the page. */
  foot: ReactNode;
};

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
   * When the server made this render of the page (epoch ms). The browser's Back brings back a copy with the `today` and `signedIn`
   * it had, so the page believes only a render newer than any it has seen, and counts the day on from the newest.
   */
  renderedAt?: number;
  /** Whether Auth.js's session says someone is signed in now. Asked once on a copy from the cache that shows the panel. Stories replace it. */
  checkSignedIn?: () => Promise<boolean>;
  openToAll?: OpenToAll;
};

/** "2026-01-10" as the date field reads it. */
const fieldDay = (day: string) => `${day.slice(5, 7)}/${day.slice(8)}/${day.slice(0, 4)}`;

type Picker = { close: () => void; setDate: (typed: string, tell: boolean) => void };
/** The calendar takes what is typed, and closes, when something else gets the focus. In Safari, Tab passes over buttons and links, so nothing did, and it stayed open over Ask. */
const leaveDate = (e: KeyboardEvent<HTMLElement>) => {
  if (e.key !== "Tab") return;
  e.stopPropagation();
  const field = e.target as HTMLInputElement & { _flatpickr?: Picker };
  field._flatpickr?.setDate(field.value, true);
  field._flatpickr?.close();
};

const bandOf = (count: number) => (count > MAX_QUESTION ? "over" : count >= COUNT_FROM ? "near" : "none");

export function LiveAsk({
  company,
  today: renderedOn,
  stillWorkingAfterMs = STILL_WORKING_MS,
  signedIn: renderedSignedIn,
  reload = () => window.location.reload(),
  renderedAt,
  checkSignedIn = signedInNow,
  openToAll,
}: Props) {
  const keep = useAskKeep();
  const { asked, ask, askAgain } = useAsk(openToAll?.failureFor, keep);
  const links = useQuoteLinks(company.id);
  const { setup: documents, checking } = useDocuments();
  const isOwn = company.id === OWN_COMPANY;
  // The render to believe: the newest the server has made, which is not the copy Back brought when that is older.
  const known = useSyncExternalStore(keep.subscribe, () => keep.render, () => undefined);
  const render = renderedAt === undefined ? undefined : newest(known, renderedAt, renderedSignedIn).render;
  const signedIn = render ? render.signedIn : renderedSignedIn;
  // Read when the page opens, and not again as time passes.
  const loadedOn = useMemo(() => (render ? serverDay(render) : renderedOn), [render, renderedOn]);
  const arrival = useArrival();
  // Back from another page: what was in the box and the date field is there, sent or not.
  const [value, setValue] = useState(keep.draft?.value ?? "");
  const [date, setDate] = useState<string | null>(keep.draft?.date ?? null);
  const [sent, setSent] = useState(keep.draft?.sent ?? null);
  // What the page showed when it was left comes back without being announced again: `quiet` while that outcome is the one on it.
  const [shown] = useState(() => (keep.seen && keep.seen === asked?.outcome ? keep.seen : null));
  const quiet = Boolean(shown) && shown === asked?.outcome;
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
  const ids = { question: useId(), date: useId(), count: useId(), limit: useId(), hint: useId() };

  // There was nothing to answer from. Until the page knows whether it is the empty one now, the question is still out.
  const waiting = Boolean(asked?.waiting) || checking;
  const failure = asked?.outcome?.failure;
  // After too many requests, Ask can't get around the wait.
  // A failure with no wait has none to count, which a clock set back from when it happened must not make one.
  const waitLeft = useSecondsLeft(failure?.waitSeconds ? failure.at + failure.waitSeconds * 1000 : 0);
  const count = countOf(value);
  const over = count > MAX_QUESTION;
  // The daily limit holds until the next UTC day starts, which the failure says.
  // It lifts when the device's clock reaches `liftsAt`, which a wrong clock puts away from the midnight the message names.
  // Or when the wait has passed on the browser's timer, so that a clock corrected meanwhile doesn't hold it back.
  // A limit is kept apart from the question it stopped, because a recorded one can be picked meanwhile.
  const stopped = useSyncExternalStore(keep.subscribe, () => keep.stopped, () => null);
  const limit = stopped ?? (failure?.limit ? failure : null);
  const reachedNow = useReached(() => !limit || limitLifted(limit));
  // Once lifted it stays lifted for that failure, whatever the clock does after.
  const liftedFailure = useRef<unknown>(null);
  if (limit && reachedNow) liftedFailure.current = limit;
  const limitReached = reachedNow || (Boolean(limit) && liftedFailure.current === limit);
  const limited = Boolean(limit) && !limitReached;
  // When the limit lifts, "today" is the new UTC day, whether the page waited or the tab slept. Never back, and never
  // earlier than the day the limit lifts on: the server's time is the device's less the clock's error as the reply showed it.
  if (limit?.resetsAt && limitReached) {
    const day = new Date(Math.max(serverNow(limit), limit.resetsAt)).toISOString().slice(0, 10);
    if (day > rolledTo.current) rolledTo.current = day;
  }
  const today = rolledTo.current > loadedOn ? rolledTo.current : loadedOn;
  const wasLimited = useRef(false);
  /** Whether the focus is on "Copy for a person", which goes when the limit lifts. */
  const onCopy = useRef(false);
  // What the message says now, which "Copy for a person" copies too: "tomorrow" goes when the reader's own day turns, by
  // the server's time, so a wrong clock doesn't move it.
  const limitWords = () => (limited && limit ? limitMessage(limit, serverNow(limit)) : [""]);
  const [limitTitle = "", ...limitRest] = limitWords();
  useWatched(() => limitWords().join(" "));
  const blocked = waiting || waitLeft > 0 || !value.trim() || over || badDate || limited;
  const status = useAnnouncement(said);
  // What Canon said stays said when the page is back, whatever was true on the way: a session that ended is still asked to sign in.
  const stop: Stop | null = failure?.signIn ?? (signedIn ? null : "start");
  const step = useAnswerStep(keep, Boolean(asked?.outcome?.answer) && !stop);
  /** The recorded question picked, while what is asked is that one and not the box's. */
  const picked = asked?.input.recorded ? keep.picked : null;
  /** The one to put the focus on, once the person is back at the list. */
  const [returnTo, setReturnTo] = useState<Recorded | null>(null);
  /** Whether the page opened on the answer, until the person goes back to the question. */
  const openedOnAnswer = useRef(step.open);
  /** The question is out, so what Canon does with it takes the place of the box. A failure that is asked again stays until there is something to show. */
  const watching = Boolean(asked && (checking || (asked.waiting && (!asked.outcome || asked.steps.length)))) && !stop;
  const openedWatching = useRef(watching);
  const doing = watching ? stepText(asked!.steps) : "";
  const onNews = useRef(false);
  onNews.current = watching && isNews(asked!.steps);
  /** The box still holds what the answer answers, on the same day. */
  const same = Boolean(asked?.outcome?.answer) && !picked && sent?.value === value && sent.date === date && (date !== null || sent.today === today);
  // Asking that opens the answer again. Not while documents are being read: the answer may be from before them.
  const answered = same && !keep.changing && (asked?.about ?? keep.documents) === keep.documents;
  // What is in the box now, or the question that was sent when the box is empty. A date field holding text that
  // can't be read gives the date the question was last sent with, which is today when it was sent with none. A
  // field emptied on purpose is not that: it means today.
  const lastAsked = picked ? undefined : asked?.input;
  const heldDate = badDate ? (lastAsked?.as_of ?? null) : date;
  const held = value.trim() ? { question: value, date: heldDate } : lastAsked && { question: lastAsked.question, date: lastAsked.as_of ?? null };

  // The box, the date and what was sent are kept above the page after every change, so that leaving it, or the shell putting
  // it up again, loses nothing. With the panel in place of the box it keeps what the panel holds, as "Sign in" does.
  useEffect(() => {
    keep.draft = stop && held ? { value: held.question, date: held.date, sent } : { value, date: heldDate, sent };
  });
  // Seen once it is on the page: not while the panel to sign in hides it.
  useEffect(() => {
    if (asked?.outcome && (!stop || failure?.signIn)) keep.seen = asked.outcome;
  }, [keep, asked?.outcome, stop]);

  // When it opens, the render it comes from says what to believe. A newer one is the server's word, and a session that
  // ended is over only if it says signed out. An older one is a copy from the cache and moves nothing: on the panel, Auth.js's
  // session is asked once whether the person has signed in since, and a clear yes brings the box back with the question.
  useEffect(() => {
    if (keep.accept(renderedAt, renderedSignedIn)) {
      if (renderedSignedIn) keep.reopen();
    } else if (stop === "start" || stop === "signed_out") {
      void keep.confirmSignedIn(checkSignedIn);
    }
  }, []);
  // A panel the page opens on takes no focus, since the reader is where they were: its title is said instead.
  const openedOnPanel = useRef(Boolean(stop));
  const hadPanel = useRef(Boolean(stop));
  useEffect(() => {
    // A panel that gives way to the box takes the focus with it when it held it: the box is where it goes. Focus anywhere else stays.
    if (!stop && hadPanel.current && document.activeElement === document.body) box.current?.focus();
    hadPanel.current = Boolean(stop);
    if (!stop) openedOnPanel.current = false;
    else if (stop !== "start" && openedOnPanel.current && !quiet) say(PANELS[stop].title);
  }, [stop]);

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
      if (!onNews.current) say(STILL_WORKING);
    }, left);
    return () => clearTimeout(timer);
  }, [waiting, sentAt, stillWorkingAfterMs]);

  // The limit has no card to take the focus, so nothing waits for one. Its message is announced by its own alert.
  useEffect(() => {
    if (!failure?.limit) return;
    // Back on the page, what it has learned since is newer.
    if (openToAll && !(keep.stopped && keep.stopped.at > failure.at)) keep.setStopped(failure);
    arrival.settle();
    say("");
  }, [failure]);

  useEffect(() => {
    if (wasLimited.current && !limited) say(ASK_AGAIN_NOW);
    wasLimited.current = limited;
  }, [limited]);
  // The questions to try and the recorded ones change places when a limit comes or goes. One that had the focus leaves it to Ask.
  const lastFocus = useRef<Element | null>(null);
  useEffect(() => {
    const note = (e: FocusEvent) => void (lastFocus.current = e.target as Element);
    document.addEventListener("focusin", note);
    return () => document.removeEventListener("focusin", note);
  }, []);
  useEffect(() => {
    if (document.activeElement === document.body && lastFocus.current?.isConnected === false) askButton.current?.focus();
    // The next list isn't the one they came back to.
    if (!limited) setReturnTo(null);
  }, [limited]);
  // "Copy for a person" goes when the limit lifts or the question comes back under 1,000. The button that went took the
  // focus with it: Ask is where it goes. Focus anywhere else stays.
  const copyShown = over || (limited && !openToAll);
  useEffect(() => {
    if (copyShown) return;
    if (onCopy.current && document.activeElement === document.body) askButton.current?.focus();
    onCopy.current = false;
  }, [copyShown]);

  // The box and the date field go while the answer is open, so what they hold is put in order for when they are back.
  // Back at the question, the focus is in the box, with the question selected so that the next one can be typed over it.
  // An edit made since it was sent is not selected.
  const holdDate = () => {
    setDate(heldDate);
    setKeptDate(heldDate ? fieldDay(heldDate) : undefined);
    setBadDate(false);
    typedDate.current = "";
  };
  const wasWatching = useRef(watching);
  useEffect(() => {
    if (watching) holdDate();
    else {
      openedWatching.current = false;
      // Nothing took the focus from the question that went: the daily limit has no card, and someone who scrolled isn't pulled to it.
      if (wasWatching.current && failure && document.activeElement === document.body) askButton.current?.focus({ preventScroll: !failure.limit });
    }
    wasWatching.current = watching;
  }, [watching]);
  // Said once, also when the person leaves and comes back on the same step.
  useEffect(() => {
    if (doing === keep.saidStep) return;
    keep.saidStep = doing;
    if (doing) say(doing);
  }, [doing]);
  // Told once it is on the page, and not again to someone back from a recorded answer.
  useEffect(() => {
    if (limited && !step.open) keep.toldLimit = limit;
  }, [limited, limit, step.open]);
  const wasOpen = useRef(step.open);
  useEffect(() => {
    if (step.open) {
      arrival.settle();
      say("");
      holdDate();
    } else {
      openedOnAnswer.current = false;
      if (wasOpen.current && picked && limited) setReturnTo(picked);
      else if (wasOpen.current && !stop) {
        box.current?.focus();
        if (same) box.current?.select();
      }
    }
    wasOpen.current = step.open;
  }, [step.open]);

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
    if (answered) return step.reopen();
    pressing.current = true;
    arrival.sent();
    setSent({ value, date, today });
    say(ASKING);
    ask({ question: value, ...(date ? { as_of: date } : {}) });
  }

  /** Its answer is recorded, so this uses up nothing. */
  function pick(next: Recorded) {
    setReturnTo(null);
    if (picked && picked.question === next.question && picked.as_of === next.as_of && asked?.outcome?.answer) return step.reopen();
    arrival.sent();
    keep.picked = next;
    ask({ question: next.question, as_of: next.as_of, recorded: true });
  }

  function arrive(result: HTMLDivElement) {
    if (quiet) return;
    arrival.arrive(result);
    say("");
  }

  const intro = (
    <header className={styles.intro}>
      <h1 className={styles.title}>Ask</h1>
      <p className={styles.lead}>{openToAll ? openToAll.lead : isOwn ? "Ask a question. Every answer quotes the document it comes from." : `Ask ${company.name} a question. Every answer quotes the policy it comes from.`}</p>
    </header>
  );
  const statusRegion = (
    <div role="status" className="cds--visually-hidden">
      {status}
    </div>
  );
  if (stop) {
    return (
      <div data-ask-step="question" className={`${styles.page} ${steps.column}`}>
        {intro}
        {statusRegion}
        <SignInPanel
          stop={stop}
          company={company.id}
          held={held}
          today={today}
          why={failure?.why}
          focus={!openedOnPanel.current}
        />
      </div>
    );
  }

  if (step.open && asked) {
    return (
      <AnswerStep
        company={company}
        asked={asked}
        // What is on the page keeps the day it was asked on.
        today={picked ? today : (sent?.today ?? today)}
        links={links}
        back="Ask another question"
        onBack={step.back}
        withPage={openedOnAnswer.current}
        quiet={quiet}
        fresh={wasWatching.current}
        note={picked && openToAll?.note(picked, today)}
        own={isOwn ? { href: sectionHref(company.id, "documents"), unread: documents && unreadLine(documents) } : undefined}
      />
    );
  }

  if (watching) {
    return (
      <div data-ask-step="question" className={`${styles.page} ${steps.column}`}>
        <Watching question={asked!.input.question} steps={asked!.steps} stillWorking={stillWorking} focus={!openedWatching.current} />
        {statusRegion}
      </div>
    );
  }

  return (
    <div data-ask-step="question" className={`${styles.page} ${steps.column}`}>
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
          aria-describedby={[openToAll && ids.hint, count >= COUNT_FROM && ids.count].filter(Boolean).join(" ") || undefined}
          onChange={(e: ChangeEvent<HTMLTextAreaElement>) => change(e.target.value)}
        />
        {openToAll && <p id={ids.hint} className={styles.meta}>{openToAll.hint}</p>}
        {/* Its space is held, so the count appearing moves nothing. It isn't a live region. */}
        <p id={ids.count} className={`${styles.meta} ${styles.count} ${over ? styles.over : ""}`}>
          {over ? overText(count) : count >= COUNT_FROM ? countText(count) : null}
        </p>
        {/* Carbon's date field sends Tab into its calendar, and with no day picked it can't get the focus
            there, so the keyboard is trapped. Tab is left to the browser. A day is typed, or picked by mouse. */}
        <div className={styles.date} onKeyDownCapture={leaveDate}>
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
        {limited && <LimitNotice key={limit?.at} id={ids.limit} title={limitTitle} rest={limitRest.slice(0, held ? 2 : 1).join(" ")} alertAfterMs={FOCUS_SETTLES_MS} quiet={quiet || limit === keep.toldLimit} />}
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
            aria-describedby={limited ? ids.limit : badDate ? `${ids.date}-error-msg` : undefined}
            onClick={press}
          >
            Ask
          </Button>
          {copyShown && (
            <CopyForHuman
              text={
                over || !failure
                  ? failureHandoff(value, date ?? today, OVER_LIMIT)
                  : failureHandoff(held?.question ?? value, held?.date ?? today, limitWords().join(" "))
              }
              contents="the question, its date and what happened"
            />
          )}
        </div>
        {/* Carbon's own spinner, but not its live region: the one announcement is the status below. */}
        {waiting && (
          <InlineLoading
            className={stillWorking ? styles.stillWorking : undefined}
            aria-live="off"
            description={stillWorking ? STILL_WORKING : ASKING}
          />
        )}
        {statusRegion}
      </div>
      {!limited && !waiting && (openToAll ? openToAll.tries.length > 0 : documents?.samples && !asked) && (
        <Suggestions
          {...(openToAll ? { title: "Or try one of these", questions: openToAll.tries } : {})}
          onPick={(question) => {
            change(question);
            box.current?.focus();
          }}
        />
      )}
      <AskOutcome
        // An answer that was put away is a step of its own, not a card under the box.
        asked={asked?.outcome?.answer || checking ? null : asked}
        askAgain={() => {
          arrival.sent();
          askAgain();
        }}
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
      {limited && openToAll?.recorded({ disabled: waitLeft > 0, onPick: pick, returnTo })}
      {openToAll?.foot}
    </div>
  );
}
