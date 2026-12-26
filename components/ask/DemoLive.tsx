"use client";
/**
 * The Ask page of the public demo with live questions on (docs/specs/live-demo.md): the full app's page, open to anyone.
 * Whether questions can be asked now is found out as it opens. While they can't, the recorded answers take the place of
 * the questions to try.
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

type Props = {
  company: TenantOption;
  /** Every company in the header's list. */
  companies: readonly TenantOption[];
  /** YYYY-MM-DD, in UTC. */
  today: string;
  /** When the server made this render of the page (epoch ms). */
  renderedAt?: number;
};

export function DemoLive({ company, companies, today, renderedAt }: Props) {
  const kb = useKbClient();
  const keep = useAskKeep();
  const list = useDemoQuestions();
  const isOwn = company.id === OWN_COMPANY;

  useEffect(() => {
    let left = false;
    void kb.demoLive().catch(() => null).then((reply) => {
      // A look that failed for another reason says nothing. Asking will.
      const failure = reply && !reply.ok ? visitorFailureOf(reply, Date.now()) : null;
      if (left || !reply || (failure && !failure.limit)) return;
      if (!failure && keep.asked?.outcome?.failure?.limit) keep.setAsked(null);
      // The same limit again is no news.
      if (keep.stopped?.limit !== failure?.limit || keep.stopped?.resetsAt !== failure?.resetsAt) keep.setStopped(failure);
    });
    return () => {
      left = true;
    };
  }, [kb, keep]);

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
