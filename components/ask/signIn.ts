/**
 * What the Ask page says to someone who has to sign in, and where its buttons go
 * (docs/specs/s4b-2b-signing-in.md). Auth.js sends them on to Canon's own pages (docs/specs/login-pages.md). No React.
 */
import { sectionHref } from "../shell/sections.ts";

/** Why the box is not there: the page opened signed out, the session ended on a press, or the account is not on the list. */
export type Stop = "start" | "signed_out" | "not_allowed";

export type Panel = {
  title: string;
  text: string;
  /** The button, a link that Auth.js sends on to Canon's sign-in or sign-out page. */
  action: string;
  /** Pressing it keeps the question for the next sign-in. Whoever signs in after another account finds an empty box. */
  keeps: boolean;
  /** Said beside the actions, and read with the button. */
  note?: string;
};

export const PANELS: Record<Stop, Panel> = {
  start: {
    title: "Sign in to ask",
    text: "Live answers are for people on Canon's list. You'll come back to this page.",
    action: "Sign in",
    keeps: true,
  },
  signed_out: {
    title: "Sign in to get your answer",
    text: "You were signed out, so this wasn't answered. It will be in the box when you come back.",
    action: "Sign in",
    keeps: true,
  },
  not_allowed: {
    title: "This account isn't on the list",
    text: "Use an account that is, or pass your question to a person.",
    action: "Use another account",
    keeps: false,
    note: "Switching accounts clears your question.",
  },
};

/** The sign-in page, or the sign-out page for another account, then back to this company's Ask page, or to `to`. */
export function authHref(stop: Stop, company: string, to = sectionHref(company, "ask")): string {
  const back = encodeURIComponent(to);
  return `/api/auth/${stop === "not_allowed" ? "signout" : "signin"}?callbackUrl=${back}`;
}
