"use client";
/** Around every sign-in page: a header with only the name and the theme, the form's side, and one real answer beside it. */
import { Content, Header, HeaderGlobalBar, HeaderName, SkipToContent } from "@carbon/react";
import type { ReactNode, Ref } from "react";
import { longDate, quotedFrom } from "../answer/answer.ts";
import { AnswerExplanation } from "../answer/AnswerExplanation.tsx";
import { MAIN_ID } from "../shell/AppShell.tsx";
import { Link } from "../shell/link.ts";
import { ShelfDrawing } from "../shell/ShelfDrawing.tsx";
import { ThemeSwitch } from "../shell/ThemeSwitch.tsx";
import { ANSWER, COMPANY, DOCUMENT, SHELF } from "./example.ts";
import styles from "./signin.module.scss";

export function SignInFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <Header aria-label="Canon">
        <SkipToContent href={`#${MAIN_ID}`} />
        <HeaderName href="/" prefix="" element={Link}>
          Canon
        </HeaderName>
        <HeaderGlobalBar>
          <ThemeSwitch />
        </HeaderGlobalBar>
      </Header>
      <Content id={MAIN_ID} tabIndex={-1} className={styles.page}>
        <div className={styles.side}>{children}</div>
        <Example />
      </Content>
    </>
  );
}

/** The title, its line, and what to do. The title can take the focus, and its line is read with it. */
export function Panel({ title, text, titleRef, children }: { title: string; text: string; titleRef?: Ref<HTMLHeadingElement>; children?: ReactNode }) {
  return (
    <div className={styles.panel}>
      <div className={styles.words}>
        <h1 ref={titleRef} tabIndex={-1} aria-describedby="sign-in-text" className={styles.title}>{title}</h1>
        <p id="sign-in-text" className={styles.text}>{text}</p>
      </div>
      {children}
    </div>
  );
}

function Example() {
  const { source, quote, effective_from } = ANSWER.citations[0]!;
  return (
    <aside className={styles.example} aria-label="An answer from Canon">
      <div className={styles.shelf} aria-hidden>
        <ShelfDrawing rules={SHELF} />
      </div>
      <div className={styles.answer}>
        <h2 className={styles.question}>{ANSWER.question}</h2>
        <div className={styles.about}>
          <p className={styles.label}>
            {COMPANY}
            <br />
            As of {longDate(ANSWER.as_of)}
          </p>
          <AnswerExplanation answer={ANSWER} />
        </div>
        <p className={styles.reading}>{ANSWER.answer}</p>
      </div>
      <figure className={styles.quote}>
        <span className={styles.label}>{quotedFrom(source)}</span>
        <blockquote>{quote}</blockquote>
        <figcaption className={styles.label}>
          {DOCUMENT}, last updated {longDate(effective_from)}
        </figcaption>
      </figure>
    </aside>
  );
}
