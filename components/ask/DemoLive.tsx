"use client";
/**
 * The Ask page of the public demo with live questions on (docs/specs/live-demo.md): the full app's page, open to anyone.
 * Whether questions can be asked now is found out as it opens. While they can't, the recorded answers take the place of
 * the questions to try, and the page looks again every minute and when someone comes back to its tab.
 */
import { useEffect } from "react";
import { useAskKeep } from "../providers/AskKeepProvider.tsx";
import { useKbClient } from "../providers/KbClientProvider.tsx";
import { nameInside, OWN_COMPANY } from "../shell/sections.ts";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { RecordedNote, YourCompany } from "./DemoAsk.tsx";
import { DemoList, useDemoQuestions } from "./DemoList.tsx";
import styles from "./demo.module.scss";
import { LiveAsk } from "./LiveAsk.tsx";
import { HINT, leadOf, triesOf, visitorFailureOf } from "./visitor.ts";

const LOOK_AGAIN_MS = 60_000;

type Props = {
  company: TenantOption;
  /** Every company in the header's list. */
  companies: readonly TenantOption[];
  /** YYYY-MM-DD, in UTC. */
  today: string;
  /** When the server made this render of the page (epoch ms). */
  renderedAt?: number;
  /** Stories shorten it. */
  lookAgainMs?: number;
};

export function DemoLive({ company, companies, today, renderedAt, lookAgainMs = LOOK_AGAIN_MS }: Props) {
  const kb = useKbClient();
  const keep = useAskKeep();
  const list = useDemoQuestions();
  const isOwn = company.id === OWN_COMPANY;

  useEffect(() => {
    let left = false;
    const look = async () => {
      const { asked } = keep;
      const reply = await kb.demoLive().catch(() => null);
      // A look that failed for another reason says nothing. Asking will.
      const failure = reply && !reply.ok ? visitorFailureOf(reply, Date.now()) : null;
      // What a question heard meanwhile is newer.
      if (left || !reply || (failure && !failure.limit) || keep.asked !== asked) return;
      if (!failure && keep.asked?.outcome?.failure?.limit) keep.setAsked(null);
      // The same limit again is no news.
      if (keep.stopped?.limit !== failure?.limit || keep.stopped?.resetsAt !== failure?.resetsAt) keep.setStopped(failure);
    };
    const lookAgain = () => {
      if (keep.stopped && !keep.waiting && document.visibilityState === "visible") void look();
    };
    void look();
    const timer = setInterval(lookAgain, lookAgainMs);
    document.addEventListener("visibilitychange", lookAgain);
    return () => {
      left = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", lookAgain);
    };
  }, [kb, keep, lookAgainMs]);

  return (
    <LiveAsk
      company={company}
      today={today}
      renderedAt={renderedAt}
      signedIn
      openToAll={{
        lead: leadOf(nameInside(company)),
        hint: HINT,
        failureFor: visitorFailureOf,
        tries: list.questions ? triesOf(list.questions) : [],
        recorded: (props) => (
          <section className={styles.intro} aria-label="Recorded answers">
            <p className={styles.lead}>These answers were recorded earlier.</p>
            <DemoList company={company} companies={companies} list={list} {...props} />
          </section>
        ),
        note: (picked, day) => <RecordedNote picked={picked} today={day} />,
        foot: !isOwn && <YourCompany />,
      }}
    />
  );
}
