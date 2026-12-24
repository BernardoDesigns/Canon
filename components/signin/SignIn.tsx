"use client";
/**
 * The form's side of /sign-in (docs/specs/login-pages.md): the form, "Check your email", or why signing in stopped.
 * They take each other's place without a new address, so the email is never in one.
 */
import { ArrowRight } from "@carbon/icons-react";
import { Button, InlineNotification, TextInput } from "@carbon/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { attempt } from "./attempt.ts";
import { addressFault, problemWords, type Problem, type Ways } from "./signin.ts";
import styles from "./signin.module.scss";
import { Panel } from "./SignInFrame.tsx";

export type Sent = "sent" | "not_listed" | "failed";

type Props = {
  ways: Ways;
  /** How long a link works. */
  minutes: number;
  /** Why the person was sent here, when signing in stopped somewhere else. */
  problem?: Problem;
  sendLink: (email: string) => Promise<Sent>;
  withGitHub: () => Promise<void>;
  /** Ends the session of someone who is signed in and not on the list. */
  leave?: () => Promise<void>;
};

export function SignIn({ ways, minutes, problem, sendLink, withGitHub, leave }: Props) {
  const [view, setView] = useState<"form" | "sent" | Problem>(problem ?? "form");
  const [email, setEmail] = useState("");
  const [fault, setFault] = useState("");
  /** Said when the focus was in the field already, so moving it there says nothing. A new number says the same words again. */
  const [said, setSaid] = useState({ press: 0, words: "" });
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (problem) title.current?.focus();
  }, [problem]);

  const show = (next: typeof view, address = email) => {
    flushSync(() => {
      setView(next);
      setEmail(address);
    });
    ((next === "form" && field.current) || title.current)?.focus();
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    const wrong = addressFault(email);
    const inField = document.activeElement === field.current;
    flushSync(() => {
      setFault(wrong);
      setSaid(({ press }) => ({ press: press + 1, words: inField ? wrong : "" }));
      setFailed(false);
      setSending(!wrong);
    });
    if (wrong) return field.current?.focus();
    const address = email.trim();
    const outcome = await sendLink(address).catch(() => "failed" as const);
    setSending(false);
    if (outcome === "failed") setFailed(true);
    else show(outcome, address);
  }

  if (view === "sent") {
    return (
      <Panel titleRef={title} title="Check your email" text={`We sent a link to ${email}. It works once, for the next ${minutes} minutes.`}>
        <Button kind="tertiary" size="lg" onClick={() => show("form")}>Use a different email</Button>
      </Panel>
    );
  }
  if (view !== "form") {
    const { action, ...words } = problemWords(minutes)[view];
    const again = () =>
      attempt(async () => {
        await leave?.();
        show("form", "");
      }, () => show("other"));
    return (
      <Panel titleRef={title} {...words}>
        <Button size="lg" onClick={again}>{action}</Button>
      </Panel>
    );
  }
  const none = !ways.email && !ways.github;
  return (
    <Panel titleRef={title} title="Sign in to Canon" text={none ? "Signing in isn't set up on this copy of Canon." : "Canon is open to people on its list."}>
      {ways.email && (
        <form className={styles.way} noValidate onSubmit={submit}>
          <span role="status" className="cds--visually-hidden">
            <span key={said.press}>{said.words}</span>
          </span>
          <TextInput
            ref={field}
            id="email"
            type="email"
            autoComplete="email"
            size="lg"
            labelText="Email"
            placeholder="name@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            invalid={Boolean(fault)}
            invalidText={fault}
            aria-describedby={fault ? "email-error-msg" : undefined}
          />
          {failed && <InlineNotification className={styles.failed} kind="error" role="alert" lowContrast hideCloseButton title="The link wasn't sent" subtitle="Try again in a minute." />}
          <Button type="submit" size="lg" className={styles.wide} renderIcon={ArrowRight} aria-disabled={sending}>{sending ? "Sending" : "Email me a link"}</Button>
        </form>
      )}
      {ways.email && ways.github && <p className={styles.or}>or</p>}
      {ways.github && (
        <form action={() => attempt(withGitHub, () => show("other"))}>
          <Button type="submit" kind="tertiary" size="lg" className={styles.wide}>Continue with GitHub</Button>
        </form>
      )}
    </Panel>
  );
}
