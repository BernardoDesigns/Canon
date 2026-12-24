"use client";
import { Button } from "@carbon/react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { attempt } from "./attempt.ts";
import { OTHER } from "./signin.ts";
import { Panel } from "./SignInFrame.tsx";

/** The form's side of /sign-out. "Use another account" on a page of Canon opens it. */
export function SignOut({ leave }: { leave: () => Promise<void> }) {
  const [failed, setFailed] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const { action, ...words } = failed ? OTHER : { title: "Sign out of Canon?", text: "You can sign in with another account next.", action: "Sign out" };
  const fail = () => {
    flushSync(() => setFailed(true));
    title.current?.focus();
  };
  return (
    <Panel titleRef={title} {...words}>
      <form action={() => attempt(leave, fail)}>
        <Button type="submit" size="lg">{action}</Button>
      </form>
    </Panel>
  );
}
