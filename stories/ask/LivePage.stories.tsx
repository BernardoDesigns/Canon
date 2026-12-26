/**
 * The Ask page outside demo mode, inside the real app shell, in mock mode
 * (docs/specs/s4b-2a-live-asking.md). `replies` is what comes back each time a
 * question is sent, in order. Every question after those gets a recorded answer,
 * picked by its date and not by its question: sent January 10, 2026, it is Halden's
 * January 10 recording (30 days); any other date, or none, is the newest one (14
 * days). Whoever walks the page can word the question any way they like, and a wrong
 * date shows the wrong policy.
 */
import { Button } from "@carbon/react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { LiveAsk } from "../../components/ask/LiveAsk.tsx";
import { openSources } from "../openSources.ts";
import { PANEL_MIN } from "../../components/clause/useQuoteLinks.ts";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { KbClientProvider } from "../../components/providers/KbClientProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { sectionHref } from "../../components/shell/sections.ts";
import type { KbClient } from "../../lib/kb/client.ts";
import { FIXTURE_TENANTS, fixtureClient, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { Answer, ApiError, AskInput } from "../../lib/kb/types.ts";
import { blockTabStorage, clearTabStorage } from "./tabStorage.ts";
import { CLOCK_STOPPED_AT, setClock, stopClock } from "./stopClock.ts";
import { recordedAnswer } from "../recordedOn.ts";
const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);
const HALDEN = "halden-goods";
const BRIGHTWATER = "brightwater-labs";
const TODAY = "2026-11-22";
/** How long a late answer takes: long enough for a test to move the focus first. */
const LATE_MS = 1000;

const RETURNS ="How many days do I have to return something?";
const REFUND = "How long does it take to get my refund after you receive my return?";
const GIFT_CARD = "Can I return a gift card?";
const SOFA = "When will my sofa ship?";
const LAMP = "My lamp showed up 10 days ago and I don't like it. Can I still send it back?";

type ApiFailure = { status: number } & ApiError;
/** The "held" ones come back when `window.releaseHeldReply()` is called, which a test does: over the daily limit, as a server error, too many requests, signed out, or as the recorded answer. */
type Held = "held limit" | "held error" | "held wait" | "held signed out" | "held answer";
type Reply = ApiFailure | Answer | "nothing yet" | "late" | "connection lost" | Held;
const isHeld = (reply: Reply): reply is Held => typeof reply === "string" && reply.startsWith("held ");
const HELD: Partial<Record<Held, ApiFailure>> = {
  "held limit": { status: 429, state: "limit_reached", error: "You've asked 25 questions today, the daily limit. It resets at midnight UTC." },
  "held error": { status: 502, state: "server_error", error: "Canon couldn't answer this question." },
  "held wait": { status: 429, state: "rate_limited", error: "Too many requests.", retry_after_seconds: 42 },
  "held signed out": { status: 401, state: "signed_out", error: "Sign in to use live answers." },
};

const SERVER_ERROR: ApiFailure = { status: 502, state: "server_error", error: "Canon couldn't answer this question." };
const RATE_LIMITED: ApiFailure = { status: 429, state: "rate_limited", error: "Too many requests.", retry_after_seconds: 42 };
const SIGNED_OUT: ApiFailure = { status: 401, state: "signed_out", error: "Sign in to use live answers." };
const NOT_ALLOWED: ApiFailure = { status: 403, state: "not_allowed", error: "This account isn't on the list for live answers." };
/** The gate's own reply (auth/gate.ts). */
const LIMIT_REACHED: ApiFailure = { status: 429, state: "limit_reached", error: "You've asked 25 questions today, the daily limit. It resets at midnight UTC." };
/** What the API client makes of a reply that isn't Canon's. */
const NOT_CANONS: ApiFailure = { status: 404, state: "bad_request", error: "Unexpected response (404)" };
/** A reply with no state and no message. */
const NO_STATE_OR_MESSAGE = { status: 404 } as ApiFailure;

/** A recorded answer, by its question and the day it answers for, as if asked today. */
const recorded = (tenant: string, question: string, asOf = TODAY) => recordedAnswer(tenant, question, TODAY, asOf);

/** What the page's pasted question holds: line breaks, a joined family emoji, accents composed and decomposed. */
const PASTED = "Can my team\u{1F468}‍\u{1F469}‍\u{1F467} return café and café stock?\nThanks \u{1F600}\u{1F600}\n";
function pastedOf(length: number): string {
  let text = "";
  while (text.length + PASTED.length <= length) text += PASTED;
  return text + "x".repeat(length - text.length);
}

type Args = {
  tenant: string;
  replies: Reply[];
  today: string;
  /** Pushes the page taller than the screen, so that a story can scroll it. */
  tall: boolean;
  stillWorkingAfterMs: number;
  /** A button that switches company without leaving the story: the shell's own list only navigates. */
  switcher: boolean;
  /** The shell's Wiki link leaves the page for a stub, and its Ask link comes back: the page is left and returned to. */
  pages: boolean;
  /** What the server says about the session when the page is made again, by the menu: false for a session that ended while it was away. */
  signedInOnReturn: boolean;
  /** What Auth.js's session answers when the page asks, after the browser's Back: yes, no, an error, or nothing until a test calls `window.releaseSignInCheck()`. */
  signInCheck: "yes" | "no" | "error" | "held";
  /** The page is first made a tenth of a second before midnight UTC, so that it is the next day soon after. */
  lateInDay: boolean;
  /** The browser's Back brings the copy from the first visit, which a router that kept an old one would. */
  backGivesFirst: boolean;
  /** False opens the page as someone who hasn't signed in. */
  signedIn: boolean;
  /** The company's rules can't be loaded, so there is no shelf beside the question. */
  rulesFail: boolean;
  onAsk: (input: AskInput) => void;
};

/** The fixtures' own client, except for how it answers. */
function scriptedClient(tenant: string, { replies, rulesFail, signedIn, onAsk }: Args, left: Reply[]): KbClient {
  const recordedClient = fixtureClient(tenant);
  const byDate = ({ as_of }: AskInput): Answer =>
    tenant === HALDEN ? recorded(tenant, RETURNS, as_of === "2026-01-10" ? "2026-01-10" : TODAY) : recorded(tenant, "How many PTO days do I get a year?");
  const answered = (data: Answer) => Promise.resolve({ ok: true as const, data });
  return {
    ...recordedClient,
    ...(!signedIn && { wiki: () => Promise.resolve({ ok: false as const, ...SIGNED_OUT }) }),
    ...(rulesFail && { wiki: () => Promise.reject(new TypeError("Failed to fetch")) }),
    ask: (input) => {
      onAsk(input);
      const reply = left.shift();
      if (!reply) return answered(byDate(input));
      if (reply === "connection lost") return Promise.reject(new TypeError("Failed to fetch"));
      if (reply === "nothing yet") return new Promise(() => {});
      if (isHeld(reply)) {
        const failure = HELD[reply];
        const result = failure ? { ok: false as const, ...failure } : { ok: true as const, data: byDate(input) };
        return new Promise((resolve) => {
          (window as unknown as { releaseHeldReply: () => void }).releaseHeldReply = () => resolve(result);
        });
      }
      if (reply === "late") return new Promise((resolve) => setTimeout(() => resolve(answered(byDate(input))), LATE_MS));
      return "status" in reply ? Promise.resolve({ ok: false, ...reply }) : answered(reply);
    },
  };
}

/**
 * Auth.js's pages aren't here, so the story answers the page's two links itself, the way a visit to
 * them would end: "Sign in" comes back signed in, and "Use another account" comes back signed out.
 * The page doesn't know: it only has its links, and the browser tab's own storage.
 */
function LivePage(args: Args) {
  const [tenant, setTenant] = useState(args.tenant);
  /** The server's render of the page: what it said and when. The menu makes a new one, and the browser's Back brings the one it kept. */
  const base = Date.parse(`${args.today}T${args.lateInDay ? "23:59:59.900" : "12:00:00.000"}Z`);
  const opened = useRef(Date.now());
  const [visit, setVisit] = useState({ signedIn: args.signedIn, count: 0, at: base });
  const cached = useRef(visit);
  const [away, setAway] = useState(false);
  const isAway = useRef(away);
  isAway.current = away;
  useEffect(() => {
    const back = () => {
      // Back from the answer to the question is the page's own step.
      if (!isAway.current) return;
      setVisit((was) => ({ ...cached.current, count: was.count }));
      setAway(false);
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  const left = useRef([...args.replies]);
  const clients = useRef(new Map<string, KbClient>());
  if (!clients.current.has(tenant)) clients.current.set(tenant, scriptedClient(tenant, args, left.current));
  /** "Reload page" starts the page over, as a reload does, one tick after the press: its own handler keeps the question first. */
  const reload = () => setTimeout(() => setVisit((was) => ({ ...was, count: was.count + 1 })));
  const followAuthLink = (e: MouseEvent<HTMLElement>) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>("a[href^='/api/auth/']");
    if (!link) return;
    e.preventDefault();
    const back = new URL(link.href).pathname.endsWith("/signin");
    // After the press has finished, as a real visit would be: the link's own handler keeps the question first.
    setTimeout(() => setVisit((was) => ({ ...was, signedIn: back, count: was.count + 1 })));
  };
  /**
   * The shell's own links to the company's other pages: Wiki leaves the page, and Ask comes back to it as a new render, with the
   * server's time (the story's own clock moved on by the device's) and what it says of the session. The browser's Back is
   * `history.back()`: it brings the render that was left, as it was.
   */
  const followSectionLink = (e: MouseEvent<HTMLElement>) => {
    const link = args.pages ? (e.target as Element).closest<HTMLAnchorElement>("a[href$='/wiki'], a[href$='/ask']") : null;
    if (!link) return;
    e.preventDefault();
    if (link.pathname.endsWith("/wiki")) {
      if (!args.backGivesFirst) cached.current = visit;
      history.pushState({}, "");
      setAway(true);
      return;
    }
    // After the press has finished, as a navigation is: the shell's own handler runs first, while the answer is still away.
    setTimeout(() => {
      setVisit((was) => ({ ...was, signedIn: args.signedInOnReturn, at: Math.max(base + Date.now() - opened.current, was.at + 1) }));
      setAway(false);
    });
  };
  /** The page asks Auth.js's session whether the person is signed in now. */
  const checkSignedIn = () => {
    const w = window as unknown as { signInChecks?: number; releaseSignInCheck?: () => void };
    w.signInChecks = (w.signInChecks ?? 0) + 1;
    if (args.signInCheck === "error") return Promise.reject(new TypeError("Failed to fetch"));
    if (args.signInCheck === "held") return new Promise<boolean>((resolve) => void (w.releaseSignInCheck = () => resolve(true)));
    return Promise.resolve(args.signInCheck === "yes");
  };
  return (
    <KbClientProvider client={clients.current.get(tenant)!}>
      {/* What the layout does: one for each company, and a visit to Auth.js's pages or a reload loads it all again. */}
      <AskKeepProvider company={`${tenant}${visit.count}`}>
        <div style={{ display: "contents" }} onClickCapture={(e) => (followAuthLink(e), followSectionLink(e))}>
          <AppShell tenants={COMPANIES} tenant={tenant}>
            <div style={args.tall ? { minHeight: "150vh" } : undefined}>
              {away ? (
                <h1>Wiki</h1>
              ) : (
                /* Keyed by company, as the page is: switching starts it over. */
                <LiveAsk
                  key={`${tenant}${visit.count}`}
                  company={fixtures(tenant).tenant}
                  today={args.today}
                  renderedAt={visit.at}
                  stillWorkingAfterMs={args.stillWorkingAfterMs}
                  signedIn={visit.signedIn}
                  reload={reload}
                  checkSignedIn={checkSignedIn}
                />
              )}
            </div>
            {args.switcher && <Button onClick={() => setTenant((now) => (now === BRIGHTWATER ? HALDEN : BRIGHTWATER))}>Switch company</Button>}
          </AppShell>
        </div>
      </AskKeepProvider>
    </KbClientProvider>
  );
}

const meta: Meta<Args> = {
  title: "Ask/Live page",
  parameters: { layout: "fullscreen" },
  args: { tenant: HALDEN, replies: [], today: TODAY, tall: false, stillWorkingAfterMs: 10_000, switcher: false, pages: false, signedInOnReturn: true, signInCheck: "no", lateInDay: false, backGivesFirst: false, signedIn: true, rulesFail: false, onAsk: fn() },
  argTypes: { replies: { control: false } },
  render: (args) => <LivePage {...args} />,
};
export default meta;
type Story = StoryObj<Args>;

const at = (story: Story = {}): Story => ({
  ...story,
  parameters: { kb: { tenant: HALDEN }, nextjs: { appDirectory: true, navigation: { pathname: sectionHref(HALDEN, "ask") } } },
});

type Context = { canvasElement: HTMLElement; args: Args };
const box = (c: Context) => within(c.canvasElement).findByRole("textbox", { name: "Your question" });
const askButton = (c: Context) => within(c.canvasElement).findByRole("button", { name: "Ask" });

const typed = (question: string) => async (c: Context) => {
  await userEvent.type(await box(c), question);
};
/** Pasted: a question of a thousand characters isn't typed one key at a time. */
const pasted = (question: string) => async (c: Context) => {
  await userEvent.click(await box(c));
  await userEvent.paste(question);
};
const pressAsk = async (c: Context) => userEvent.click(await askButton(c));
const picked = (date: string) => async (c: Context) => {
  const field = await within(c.canvasElement).findByLabelText("Date");
  await userEvent.type(field, date);
  await userEvent.tab();
};
/** Waits for the page to hand the answer over: the result is there and has the focus. */
const arrived = async (c: Context) => {
  const result = await within(c.canvasElement).findByRole("group", { name: /^(Answer to|Result)/ });
  await waitFor(() => expect(result).toHaveFocus());
};
/** From the answer back to the question. */
const askAnother = async (c: Context) => {
  await userEvent.click(await within(c.canvasElement).findByRole("button", { name: "Ask another question" }));
  await waitFor(async () => expect(await box(c)).toHaveFocus());
};
const then = (...steps: ((c: Context) => Promise<unknown>)[]) => async (c: Context) => {
  for (const step of steps) await step(c);
};

export const Idle = at();

/** The question works the same without the shelf. */
export const NoShelf = at({ args: { rulesFail: true } });

export const QuestionTyped = at({ play: typed(RETURNS) });

/** The count appears at 900, and nothing around it moves. */
export const NearTheLengthLimit = at({ play: pasted(pastedOf(950)) });

export const TooLong = at({
  play: then(pasted(pastedOf(1012)), pressAsk, async (c) => expect(await box(c)).toHaveFocus()),
});

export const DatePicked = at({
  play: then(typed(RETURNS), picked("01/10/2026"), async (c) => expect(await within(c.canvasElement).findByLabelText("Date")).toHaveValue("01/10/2026")),
});

export const Pending = at({ args: { replies: ["nothing yet"] }, play: then(typed(RETURNS), pressAsk) });

export const StillWorking = at({
  args: { replies: ["nothing yet"], stillWorkingAfterMs: 100 },
  play: then(typed(RETURNS), pressAsk, async (c) => expect(await within(c.canvasElement).findByText(/^Still working/)).toBeVisible()),
});

export const AnsweredToday = at({ play: then(typed(RETURNS), pressAsk, arrived) });

/** From 66rem wide, a quote's name opens its clause in the panel beside the answer (docs/specs/s1c-clause-panel.md), and nothing is asked again. */
export const ClauseInPanel = at({
  play: then(typed(RETURNS), pressAsk, arrived, async (c) => {
    const canvas = within(c.canvasElement);
    await openSources(c.canvasElement);
    // This page's recorded answers come without the wiki's titles, so the quote is named from its id.
    const link = await canvas.findByRole("link", { name: "Returns window, version 2" });
    if (!matchMedia(PANEL_MIN).matches) return;
    await userEvent.click(link);
    const panel = await canvas.findByRole("complementary", { name: "Clause" });
    await waitFor(() => expect(within(panel).getByRole("heading", { level: 2, name: "Return window" })).toHaveFocus());
    await expect(c.args.onAsk).toHaveBeenCalledTimes(1);
    // The place is held while the panel opens; once it has settled the page goes back to its top, so the still shows the whole page.
    await new Promise((resolve) => setTimeout(resolve, 800));
    window.scrollTo(0, 0);
  }),
});

export const AnsweredPastDate = at({
  play: then(typed(RETURNS), picked("01/10/2026"), pressAsk, arrived, async (c) => {
    await expect(c.args.onAsk).toHaveBeenCalledWith({ question: RETURNS, as_of: "2026-01-10" });
  }),
});

/** The recorded answer with its confidence cut to low, by hand: no recorded Halden answer is low. */
export const LowConfidence = at({ args: { replies: [{ ...recorded(HALDEN, REFUND), confidence: "low" }] }, play: then(typed(REFUND), pressAsk, arrived) });

export const AnsweredQuestionEdited = at({
  play: then(typed(RETURNS), pressAsk, arrived, askAnother, typed(" Thanks."), async (c) => expect(await askButton(c)).toHaveAttribute("aria-disabled", "false")),
});

export const AnsweredDateChanged = at({
  play: then(typed(RETURNS), pressAsk, arrived, askAnother, picked("02/01/2026"), async (c) => expect(await askButton(c)).toHaveAttribute("aria-disabled", "false")),
});

/** Back at the question, with the answer put away. */
export const BackOnStepOne = at({ play: then(typed(RETURNS), picked("01/10/2026"), pressAsk, arrived, askAnother) });

/** The same question and date again: the answer that is already there opens, and nothing is sent. */
export const SameQuestionAgain = at({
  play: then(typed(RETURNS), pressAsk, arrived, askAnother, pressAsk, arrived, async (c) => {
    await expect(c.args.onAsk).toHaveBeenCalledTimes(1);
  }),
});

export const HandedOff = at({ args: { replies: [recorded(HALDEN, GIFT_CARD)] }, play: then(typed(GIFT_CARD), pressAsk, arrived) });

export const HandoffWithNoReason = at({
  args: { replies: [{ ...recorded(HALDEN, GIFT_CARD), escalate_reason: "" }] },
  play: then(typed(GIFT_CARD), pressAsk, arrived),
});

export const OneCitation = at({ args: { replies: [recorded(HALDEN, SOFA)] }, play: then(typed(SOFA), pressAsk, arrived) });

/** The most the data has: four. The longest string is the box's own, at the server's cap. */
export const FourCitations = at({ args: { replies: [recorded(HALDEN, LAMP)] }, play: then(typed(LAMP), pressAsk, arrived) });

export const LongestString = at({ play: then(pasted(pastedOf(1000)), pressAsk, arrived) });

export const Failed = at({ args: { replies: [SERVER_ERROR] }, play: then(typed(RETURNS), pressAsk, arrived) });

/** A host's timeout: a 5xx that isn't in Canon's words, so it may have counted. */
const HOST_TIMEOUT: ApiFailure = { status: 504, state: "server_error", error: "Unexpected response (504)" };
export const ServerErrorNotCanons = at({ args: { replies: [HOST_TIMEOUT] }, play: then(typed(RETURNS), pressAsk, arrived) });

export const NetworkError =at({ args: { replies: ["connection lost"] }, play: then(typed(RETURNS), pressAsk, arrived) });

export const TooManyRequests = at({ args: { replies: [RATE_LIMITED] }, beforeEach: stopClock, play: then(typed(RETURNS), pressAsk, arrived) });

export const TooManyRequestsWaitOver = at({
  args: { replies: [RATE_LIMITED] },
  beforeEach: stopClock,
  play: then(typed(RETURNS), pressAsk, arrived, async (c) => {
    setClock(CLOCK_STOPPED_AT + (RATE_LIMITED.retry_after_seconds ?? 0) * 1000);
    await waitFor(async () => expect(await askButton(c)).toHaveAttribute("aria-disabled", "false"));
  }),
});

const panel = (c: Context, name: string) => within(c.canvasElement).findByRole("group", { name });
const press = async (c: Context, name: string) => userEvent.click(await within(c.canvasElement).findByRole("link", { name }));
/** The panel has the focus, and is read once: by its name and description, with no live region. */
const stopped = (name: string) => async (c: Context) => {
  const found = await panel(c, name);
  await waitFor(() => expect(found).toHaveFocus());
};

/** Nobody is signed in when the page opens: a panel, and no box. */
export const SignedOut = at({ args: { signedIn: false } });

export const SessionEnded = at({ args: { replies: [SIGNED_OUT] }, play: then(typed(RETURNS), pressAsk, stopped("Sign in to get your answer")) });

export const SessionEndedWithDate = at({
  args: { replies: [SIGNED_OUT] },
  play: then(typed(RETURNS), picked("01/10/2026"), pressAsk, stopped("Sign in to get your answer")),
});

export const NotOnTheList = at({ args: { replies: [NOT_ALLOWED] }, play: then(typed(RETURNS), pressAsk, stopped("This account isn't on the list")) });

export const SessionEndedLongestString = at({ args: { replies: [SIGNED_OUT] }, play: then(pasted(pastedOf(1000)), pressAsk, stopped("Sign in to get your answer")) });

export const SessionEndedShortestQuestion = at({ args: { replies: [SIGNED_OUT] }, play: then(typed("?"), pressAsk, stopped("Sign in to get your answer")) });

/** The whole page for the walk: the session ends on the first Ask, and "Sign in" comes back signed in. */
export const SessionEndsOnFirstAsk = at({ args: { replies: [SIGNED_OUT] } });

/** A question asked for January 10 that the connection lost; the next press, "Ask again", comes back signed out or refused. */
const lostThenStopped = (second: ApiFailure): Story => at({ args: { replies: ["connection lost", second] }, play: then(typed(RETURNS), picked("01/10/2026"), pressAsk, arrived) });
export const LostThenSessionEnded = lostThenStopped(SIGNED_OUT);
export const LostThenNotOnTheList = lostThenStopped(NOT_ALLOWED);

/** The question was sent with a date and the connection lost; then the date field got text that can't be read, and "Ask again" came back signed out. */
const unreadableDate = async (c: Context) => {
  const field = await within(c.canvasElement).findByLabelText("Date");
  await userEvent.clear(field);
  await userEvent.type(field, "not a date");
  await userEvent.tab();
  await waitFor(() => expect(field).toBeInvalid());
  await userEvent.click(await within(c.canvasElement).findByRole("button", { name: /^Ask again/ }));
  await stopped("Sign in to get your answer")(c);
};
export const SessionEndedAfterAnUnreadableDate = at({
  args: { replies: ["connection lost", SIGNED_OUT] },
  play: then(typed(RETURNS), picked("01/10/2026"), pressAsk, arrived, unreadableDate),
});

/** The same, for a question sent with no date: it stays today. */
export const SessionEndedAfterAnUnreadableDateNoneSent = at({
  args: { replies: ["connection lost", SIGNED_OUT] },
  play: then(typed(RETURNS), pressAsk, arrived, unreadableDate),
});

/** The box was edited after the failure, and "Ask again" came back signed out: the panel holds the edit. */
export const SessionEndedAfterAnEdit = at({
  args: { replies: ["connection lost", SIGNED_OUT] },
  play: then(typed(RETURNS), pressAsk, arrived, typed(" Thanks."), async (c) => {
    await userEvent.click(await within(c.canvasElement).findByRole("button", { name: /^Ask again/ }));
    const found = await panel(c, "Sign in to get your answer");
    await waitFor(() => expect(found).toHaveFocus());
    await expect(found).toHaveTextContent(`${RETURNS} Thanks.`);
  }),
});

const inBox = async (c: Context, question: string) => {
  const found = await box(c);
  await waitFor(() => expect(found).toHaveValue(question));
  await expect(found).toHaveFocus();
};
const kept = () => Object.keys(sessionStorage).filter((key) => key.startsWith("canon:ask:kept:"));

/** Asked, signed out, signed in again: the question and its date are in their fields, are not sent, and are no longer kept. */
export const QuestionKeptThroughSignIn = at({
  args: { replies: [SIGNED_OUT] },
  beforeEach: clearTabStorage,
  play: then(typed(RETURNS), picked("01/10/2026"), pressAsk, stopped("Sign in to get your answer"), async (c) => {
    await press(c, "Sign in");
    await inBox(c, RETURNS);
    await expect(await within(c.canvasElement).findByLabelText("Date")).toHaveValue("01/10/2026");
    await expect(kept()).toEqual([]);
    await expect(c.args.onAsk).toHaveBeenCalledTimes(1);
  }),
});

/** No date was picked, so none comes back: the field reads today again. */
export const QuestionKeptWithoutDate = at({
  args: { replies: [SIGNED_OUT] },
  beforeEach: clearTabStorage,
  play: then(typed(RETURNS), pressAsk, stopped("Sign in to get your answer"), async (c) => {
    await press(c, "Sign in");
    await inBox(c, RETURNS);
    await expect(await within(c.canvasElement).findByLabelText("Date")).toHaveValue("");
  }),
});

/** "Use another account" takes the question with it: whoever signs in next finds an empty box. */
export const QuestionClearedByAnotherAccount = at({
  args: { replies: [NOT_ALLOWED] },
  beforeEach: clearTabStorage,
  play: then(typed(RETURNS), pressAsk, stopped("This account isn't on the list"), async (c) => {
    // A question kept earlier in this tab goes too.
    sessionStorage.setItem("canon:ask:kept:brightwater-labs", JSON.stringify({ question: "x", date: null }));
    await press(c, "Use another account");
    await panel(c, "Sign in to ask");
    await expect(kept()).toEqual([]);
    await press(c, "Sign in");
    const found = await box(c);
    await expect(found).toHaveValue("");
    await expect(c.args.onAsk).toHaveBeenCalledTimes(1);
  }),
});

/** The tab's storage refuses every call: signing in still works, with an empty box and no error. */
export const StorageBlocked = at({
  args: { replies: [SIGNED_OUT] },
  beforeEach: blockTabStorage,
  play: then(typed(RETURNS), pressAsk, stopped("Sign in to get your answer"), async (c) => {
    await press(c, "Sign in");
    await expect(await box(c)).toHaveValue("");
    // Carbon's box keeps an empty alert of its own. An error would have words in it.
    const alerts = [...c.canvasElement.querySelectorAll("[role=alert]")].filter((alert) => alert.textContent?.trim());
    await expect(alerts).toHaveLength(0);
  }),
});

/** The reader scrolls by hand while the answer is on its way, so it takes neither the focus nor the scroll. */
export const ArrivedAfterScroll = at({
  args: { replies: ["late"], tall: true },
  play: then(typed(RETURNS), pressAsk, async (c) => {
    window.dispatchEvent(new WheelEvent("wheel"));
    window.scrollTo(0, 120);
    await within(c.canvasElement).findByRole("group", { name: /^Answer to/ }, { timeout: 3000 });
  }),
});

/** The answer comes a second after the press. The tests move on, or don't, in between. */
export const AnswerLate = at({ args: { replies: ["late"] }, play: then(typed(RETURNS)) });

/** Typed and sent, then the company is switched while it waits: its answer never shows under the other one. */
export const CompanySwitchedWhilePending = at({
  args: { replies: ["late"], switcher: true },
  play: then(typed(RETURNS), pressAsk, async (c) => {
    await userEvent.click(await within(c.canvasElement).findByRole("button", { name: "Switch company" }));
  }),
});

/** One press sends one request, however it is made. */
export const DoubleClick = at({
  args: { replies: ["late"] },
  play: then(typed(RETURNS), async (c) => {
    await userEvent.dblClick(await askButton(c));
    await arrived(c);
    await expect(c.args.onAsk).toHaveBeenCalledTimes(1);
  }),
});

export const EnterHeldDown = at({
  args: { replies: ["late"] },
  play: then(typed(RETURNS), async (c) => {
    (await askButton(c)).focus();
    await userEvent.keyboard("{Enter>5/}");
    await userEvent.keyboard("{/Enter}");
    await arrived(c);
    await expect(c.args.onAsk).toHaveBeenCalledTimes(1);
  }),
});

/** The pointer is put over Ask by whoever takes the screenshot. */
export const Hover = at({ play: typed(RETURNS) });

export const Focus = at({
  play: then(typed(RETURNS), async (c) => {
    (await askButton(c)).focus();
    await expect(await askButton(c)).toHaveFocus();
  }),
});

/** The daily limit (docs/specs/s4b-2b-limits-and-failures.md): no card, a message above a disabled Ask. */
const limitMessage = (c: Context) => within(c.canvasElement).findByText("You've asked today's 25 questions.");
const limited = async (c: Context) => {
  await limitMessage(c);
  await expect(await askButton(c)).toHaveAttribute("aria-disabled", "true");
};
const limitedFor = (steps: ((c: Context) => Promise<unknown>)[]): Story =>
  at({ args: { replies: [LIMIT_REACHED] }, beforeEach: stopClock, play: then(...steps, pressAsk, limited) });

export const DailyLimitReached = limitedFor([typed(RETURNS)]);

export const DailyLimitLongestString = limitedFor([pasted(pastedOf(1000))]);

export const DailyLimitShortestQuestion = limitedFor([typed("?")]);

/** A lost connection, and then "Ask again" comes back over the limit: the card goes, and the focus goes to Ask. */
export const LostThenDailyLimit = at({
  args: { replies: ["connection lost", LIMIT_REACHED] },
  beforeEach: stopClock,
  play: then(typed(RETURNS), pressAsk, arrived),
});

/** The clock is 04:00 UTC, so the reset at midnight UTC is on the reader's next day in nearly every time zone. */
export const DailyLimitUntilTomorrow = at({
  args: { replies: [LIMIT_REACHED] },
  beforeEach: () => {
    const realNow = Date.now;
    setClock(Date.parse("2026-11-22T04:00:00Z"));
    return () => {
      Date.now = realNow;
    };
  },
  play: then(typed(RETURNS), pressAsk, limited),
});

/** "Ask again" is waiting for a reply that a test releases, over the limit, so the test can move the focus first. */
export const LostThenDailyLimitHeld = at({
  args: { replies: ["connection lost", "held limit"] },
  beforeEach: stopClock,
  play: then(typed(RETURNS), pressAsk, arrived),
});

/** Midnight UTC passes: the message goes, Ask enables itself, and the question is still in the box and not sent. */
export const DailyLimitOver = at({
  args: { replies: [LIMIT_REACHED] },
  beforeEach: stopClock,
  play: then(typed(RETURNS), pressAsk, limited, async (c) => {
    setClock(Date.parse("2026-11-23T00:00:00Z"));
    await waitFor(async () => expect(await askButton(c)).toHaveAttribute("aria-disabled", "false"));
    await expect(within(c.canvasElement).queryByText("You've asked today's 25 questions.")).toBeNull();
    await expect(await box(c)).toHaveValue(RETURNS);
    await expect(c.args.onAsk).toHaveBeenCalledTimes(1);
  }),
});

/**
 * The daily limit on a wrong clock (docs/specs/daily-limit-wrong-clock.md): the limit was reached at 23:57 UTC, so the
 * reply says 180 seconds. "No wait sent" is DailyLimitReached, which has no wait in its reply.
 */
const LIMIT_IN_3_MINUTES: ApiFailure = { ...LIMIT_REACHED, retry_after_seconds: 180 };
const wrongClock = (deviceTime: string, ...after: ((c: Context) => Promise<unknown>)[]): Story =>
  wrongClockWith([LIMIT_IN_3_MINUTES], deviceTime, ...after);
const wrongClockWith = (replies: Reply[], deviceTime: string, ...after: ((c: Context) => Promise<unknown>)[]): Story =>
  at({
    args: { replies },
    beforeEach: () => {
      const realNow = Date.now;
      setClock(Date.parse(deviceTime));
      return () => {
        Date.now = realNow;
      };
    },
    play: then(typed(RETURNS), pressAsk, limited, ...after),
  });

/** 5 minutes fast: the device reads 00:02 on the 23rd while the server is at 23:57 on the 22nd. */
export const DailyLimitFastClock = wrongClock("2026-11-23T00:02:00Z");

/** 5 minutes slow: the device reads 23:52 on the 22nd. */
export const DailyLimitSlowClock = wrongClock("2026-11-22T23:52:00Z");

/** The 3 minutes pass on the fast clock: Ask enables itself, with the question in the box and not sent a second time. */
export const DailyLimitOverFastClock = wrongClock("2026-11-23T00:02:00Z", async (c) => {
  setClock(Date.parse("2026-11-23T00:05:00Z"));
  await waitFor(async () => expect(await askButton(c)).toHaveAttribute("aria-disabled", "false"));
  await expect(await box(c)).toHaveValue(RETURNS);
  await expect(c.args.onAsk).toHaveBeenCalledTimes(1);
});

/** 3 hours fast, the limit reached at 12:00 UTC (the device reads 15:00), so the reply says 12 hours. A test then corrects the clock. */
export const DailyLimitFastClockThreeHours = wrongClockWith([{ ...LIMIT_REACHED, retry_after_seconds: 43_200 }], "2026-11-22T15:00:00Z");

/** 2 hours slow, the limit reached at 12:00 UTC (the device reads 10:00), so the reply says 12 hours. A test then wakes the page late. */
export const DailyLimitSlowClockTwoHours = wrongClockWith([{ ...LIMIT_REACHED, retry_after_seconds: 43_200 }], "2026-11-22T10:00:00Z");

/** 5 minutes slow, and the second Ask comes back over the limit too, for a test that moves the clock forward. */
export const DailyLimitSlowClockTwice = wrongClockWith([LIMIT_IN_3_MINUTES, LIMIT_IN_3_MINUTES], "2026-11-22T23:52:00Z");

/** The whole page for the walk: the first Ask comes back over the daily limit. */
export const DailyLimitOnFirstAsk = at({ args: { replies: [LIMIT_REACHED] } });

/** A reply that isn't Canon's: Reload page, then Copy for a person, and no Ask again. */
export const UnknownError = at({ args: { replies: [NOT_CANONS] }, play: then(typed(RETURNS), pressAsk, arrived) });

export const MissingOptionalFields = at({ args: { replies: [NO_STATE_OR_MESSAGE] }, play: then(typed(RETURNS), pressAsk, arrived) });

/** "Reload page" starts the page over (the story does it one tick later): the question and its date are back, and not sent. */
export const ReloadedAfterUnknownError = at({
  args: { replies: [NOT_CANONS] },
  beforeEach: clearTabStorage,
  play: then(typed(RETURNS), picked("01/10/2026"), pressAsk, arrived, async (c) => {
    await userEvent.click(await within(c.canvasElement).findByRole("button", { name: "Reload page" }));
    await inBox(c, RETURNS);
    await expect(await within(c.canvasElement).findByLabelText("Date")).toHaveValue("01/10/2026");
    await expect(within(c.canvasElement).queryByRole("group", { name: "Result" })).toBeNull();
    await expect(kept()).toEqual([]);
    await expect(c.args.onAsk).toHaveBeenCalledTimes(1);
  }),
});

/** Nothing typed: Ask can still be reached, and does nothing. */
export const Disabled = at({
  play: async (c) => {
    const ask = await askButton(c);
    ask.focus();
    await expect(ask).toHaveAttribute("aria-disabled", "true");
    await expect(ask).toHaveFocus();
  },
});

/**
 * Leaving for another page of the company and coming back (docs/specs/s4b-3-leaving.md): the shell's "Wiki" link leaves
 * for a stub, and its "Ask" link comes back, as the menu does, with a new render from the server. `back` is the browser's Back
 * button: it brings the render that was left, with the day and the sign-in it had then. At a phone's width the menu is shut,
 * so the play functions press its links with `click()`. The reply a "held" story waits for is released by `release`.
 */
const leaving = (story: Story): Story => at({ ...story, args: { pages: true, ...story.args } });
const navLink = async (c: Context, name: string) => (await within(c.canvasElement).findByRole("link", { name, hidden: true })).click();
const leave = (c: Context) => navLink(c, "Wiki");
const comeBack = (c: Context) => navLink(c, "Ask");
const back = async (c: Context) => {
  history.back();
  await waitFor(() => expect(within(c.canvasElement).queryByRole("heading", { name: "Wiki" })).toBeNull());
};
const release = async () => (window as unknown as { releaseHeldReply: () => void }).releaseHeldReply();
const dateField = (c: Context) => within(c.canvasElement).findByLabelText("Date");
const result = (c: Context, name: RegExp | string = /^(Answer to|Result)/) => within(c.canvasElement).findByRole("group", { name });
/** The page, left and back. */
const awayAndBack = then(leave, comeBack);
const nothingSentAgain = (c: Context) => expect(c.args.onAsk).toHaveBeenCalledTimes(1);
const NEXT_DAY = Date.parse("2026-11-23T00:00:00Z");

/** The whole page for the walk, and for the specs that leave and come back themselves. */
export const LeavingIdle = leaving({});

/** The first Ask comes back over the daily limit, and a test moves the clock while the page is away. */
export const LeavingDailyLimit = leaving({ args: { replies: [LIMIT_REACHED] }, beforeEach: stopClock });

/** The first Ask comes back as a server error. */
export const LeavingFailed = leaving({ args: { replies: [SERVER_ERROR] } });

/** The whole page with a button to switch company, for a test that types, switches and looks. */
export const CompanySwitcher = leaving({ args: { switcher: true } });

export const TypedQuestionKept = leaving({
  play: then(typed(RETURNS), picked("01/10/2026"), awayAndBack, async (c) => {
    await expect(await box(c)).toHaveValue(RETURNS);
    await expect(await dateField(c)).toHaveValue("01/10/2026");
    await expect(within(c.canvasElement).queryByRole("group", { name: /^(Answer to|Result)/ })).toBeNull();
    await expect(c.args.onAsk).not.toHaveBeenCalled();
  }),
});

export const NothingTypedKept = leaving({
  play: then(awayAndBack, async (c) => {
    await expect(await box(c)).toHaveValue("");
    await expect(await dateField(c)).toHaveValue("");
  }),
});

/** No date was picked, so the field still says today, by the day the person came back. */
export const NoDateKept = leaving({
  play: then(typed(RETURNS), awayAndBack, async (c) => {
    await expect(await box(c)).toHaveValue(RETURNS);
    await expect(await dateField(c)).toHaveAttribute("placeholder", expect.stringMatching(/^Today, /));
  }),
});

export const ShortestQuestionKept = leaving({ play: then(typed("?"), awayAndBack, async (c) => expect(await box(c)).toHaveValue("?")) });

export const LongestStringKept = leaving({
  play: then(pasted(pastedOf(1000)), awayAndBack, async (c) => expect((await box(c)) as HTMLTextAreaElement).toHaveValue(pastedOf(1000))),
});

/** Sent, and the page was left before anything came back: it still waits, and nothing was sent a second time. */
export const StillWaitingOnReturn = leaving({
  args: { replies: ["nothing yet"] },
  play: then(typed(RETURNS), pressAsk, awayAndBack, async (c) => {
    await within(c.canvasElement).findByText("Asking…");
    await expect(await within(c.canvasElement).findByRole("heading", { level: 1, name: RETURNS })).toBeVisible();
    await nothingSentAgain(c);
  }),
});

/** Sent 0.1 seconds before the page was left, and 0.3 seconds had passed when it was back: "Still working" counts from the press. */
export const StillWorkingOnReturn = leaving({
  args: { replies: ["nothing yet"], stillWorkingAfterMs: 200 },
  play: then(typed(RETURNS), pressAsk, leave, () => new Promise((resolve) => setTimeout(resolve, 400)), comeBack, async (c) => {
    await expect(await within(c.canvasElement).findByText(/^Still working/)).toBeVisible();
    await nothingSentAgain(c);
  }),
});

/** The reply is held until the page is left, then let go: the answer is there when the page is back. */
export const AnswerArrivedWhileAway = leaving({
  args: { replies: ["held answer"] },
  play: then(typed(RETURNS), pressAsk, leave, release, comeBack, async (c) => {
    await expect(await result(c, `Answer to: ${RETURNS}`)).toBeVisible();
    await nothingSentAgain(c);
  }),
});

export const FailedWhileAway = leaving({
  args: { replies: ["held error"] },
  play: then(typed(RETURNS), pressAsk, leave, release, comeBack, async (c) => {
    await expect(await result(c, "Result")).toBeVisible();
    await within(c.canvasElement).findByRole("button", { name: "Ask again" });
    await nothingSentAgain(c);
  }),
});

/** Asked, answered and read, then away and back: the answer is there, on its own. */
export const AnswerKept = leaving({
  play: then(typed(RETURNS), pressAsk, arrived, awayAndBack, async (c) => {
    await expect(await result(c, `Answer to: ${RETURNS}`)).toBeVisible();
    await expect(within(c.canvasElement).queryByRole("textbox", { name: "Your question" })).toBeNull();
    await nothingSentAgain(c);
  }),
});

export const FailureKept = leaving({
  args: { replies: [SERVER_ERROR] },
  play: then(typed(RETURNS), pressAsk, arrived, awayAndBack, async (c) => {
    await expect(await result(c, "Result")).toBeVisible();
    await within(c.canvasElement).findByRole("button", { name: "Ask again" });
    await nothingSentAgain(c);
  }),
});

/** The wait after too many requests goes on counting while the page is away. */
export const WaitKept = leaving({
  args: { replies: [RATE_LIMITED] },
  play: then(typed(RETURNS), pressAsk, arrived, awayAndBack, async (c) => {
    await expect(await within(c.canvasElement).findByRole("button", { name: /^Ask again/ })).toHaveAttribute("aria-disabled", "true");
  }),
});

export const DailyLimitKept = leaving({
  args: { replies: [LIMIT_REACHED] },
  beforeEach: stopClock,
  play: then(typed(RETURNS), pressAsk, limited, awayAndBack, limited, async (c) => {
    await expect(await box(c)).toHaveValue(RETURNS);
    await within(c.canvasElement).findByRole("button", { name: "Copy for a person" });
    await nothingSentAgain(c);
  }),
});

/** Midnight UTC passes while the page is away: no message, Ask works, the question is in the box, and "Today" is the new day. */
export const DailyLimitLiftedWhileAway = leaving({
  args: { replies: [LIMIT_REACHED] },
  beforeEach: stopClock,
  play: then(typed(RETURNS), pressAsk, limited, leave, async () => setClock(NEXT_DAY), comeBack, async (c) => {
    await waitFor(async () => expect(await askButton(c)).toHaveAttribute("aria-disabled", "false"));
    await expect(within(c.canvasElement).queryByText("You've asked today's 25 questions.")).toBeNull();
    await expect(await box(c)).toHaveValue(RETURNS);
    await expect(await dateField(c)).toHaveAttribute("placeholder", "Today, November 23, 2026 (UTC)");
    await nothingSentAgain(c);
  }),
});

/** The session ended on the press, and it is still ended on return: the panel is there with the question in it. */
export const SignInPanelKept = leaving({
  args: { replies: [SIGNED_OUT], signedInOnReturn: false },
  play: then(typed(RETURNS), picked("01/10/2026"), pressAsk, stopped("Sign in to get your answer"), awayAndBack, async (c) => {
    const found = await panel(c, "Sign in to get your answer");
    await expect(found).toHaveTextContent(RETURNS);
    await expect(found).not.toHaveFocus();
    await nothingSentAgain(c);
  }),
});

/** Signed in from another tab meanwhile: the box is back with the question and its date, and nothing was sent. */
export const SignedInElsewhere = leaving({
  args: { replies: [SIGNED_OUT] },
  play: then(typed(RETURNS), picked("01/10/2026"), pressAsk, stopped("Sign in to get your answer"), awayAndBack, async (c) => {
    await expect(await box(c)).toHaveValue(RETURNS);
    await expect(await dateField(c)).toHaveValue("01/10/2026");
    await nothingSentAgain(c);
  }),
});

/**
 * Back (the browser's cached copy, with the day and the sign-in it had): the session ended on a press and Auth.js says it still
 * is. The panel is there at once and stays, and the box never shows in between.
 */
export const BackWhileStillSignedOut = leaving({
  args: { replies: [SIGNED_OUT], signInCheck: "no" },
  play: then(typed(RETURNS), pressAsk, stopped("Sign in to get your answer"), leave, back, async (c) => {
    await expect(within(c.canvasElement).queryByRole("textbox", { name: "Your question" })).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 300));
    await expect(await panel(c, "Sign in to get your answer")).toHaveTextContent(RETURNS);
    await expect(within(c.canvasElement).queryByRole("textbox", { name: "Your question" })).toBeNull();
  }),
});

/** The page is first made just before midnight UTC: when it is back a moment later, "Today" is the next day, with nobody asked. */
export const BackAfterMidnight = leaving({
  args: { lateInDay: true },
  play: then(typed(RETURNS), leave, () => new Promise((resolve) => setTimeout(resolve, 300)), back, async (c) => {
    await waitFor(async () => expect(await dateField(c)).toHaveAttribute("placeholder", "Today, November 23, 2026 (UTC)"));
    await expect(await box(c)).toHaveValue(RETURNS);
  }),
});

/** The page opened signed out and the person signed in from another tab: Back asks Auth.js's session, and the box is back. */
export const BackSignedInFromAnotherTab = leaving({
  args: { signedIn: false, signInCheck: "yes" },
  play: then(async (c) => panel(c, "Sign in to ask"), leave, back, async (c) => expect(await box(c)).toBeVisible()),
});

/** Just the page, for specs that press the shell's links and Back themselves, with the answer to "signed in now?" held until a test lets it go. */
export const LeavingCheckHeld = leaving({ args: { signInCheck: "held" } });

/** The session ended on a press. Back asks Auth.js's session, which answers each way the spec needs. */
const endedOnPress = (signInCheck: Args["signInCheck"]) => leaving({ args: { replies: [SIGNED_OUT], signInCheck } });
export const LeavingEndedCheckFails = endedOnPress("error");
export const LeavingEndedCheckNo = endedOnPress("no");
export const LeavingEndedCheckYes = endedOnPress("yes");
export const LeavingEndedCheckHeld = endedOnPress("held");

/** A reply held until a test lets it go, which comes while the page is away. */
export const LeavingHeldError = leaving({ args: { replies: ["held error"] } });
export const LeavingHeldWait = leaving({ args: { replies: ["held wait"] } });
export const LeavingHeldLimit = leaving({ args: { replies: ["held limit"] }, beforeEach: stopClock });
export const LeavingHeldSignedOut = leaving({ args: { replies: ["held signed out"] } });

/** The copy Back brings is the first render, which says signed in, and the one the menu made since says the session ended. */
export const LeavingOlderCopy = leaving({ args: { signedInOnReturn: false, backGivesFirst: true } });

/** Sent, the box emptied, "Ask again" came back signed out: the panel holds the sent question, and so does the box when it is back. */
export const PanelOfEmptiedBoxKept = leaving({
  args: { replies: ["connection lost", SIGNED_OUT] },
  play: then(typed(RETURNS), pressAsk, arrived, async (c) => userEvent.clear(await box(c)), async (c) => {
    await userEvent.click(await within(c.canvasElement).findByRole("button", { name: /^Ask again/ }));
    await stopped("Sign in to get your answer")(c);
  }, leave, comeBack, async (c) => {
    await waitFor(async () => expect(await box(c)).toHaveValue(RETURNS));
    await expect(c.args.onAsk).toHaveBeenCalledTimes(2);
  }),
});

/** An edit made after an answer comes back where the person left it, not selected over. */
export const EditBesideAnswerKept = leaving({
  play: then(typed(RETURNS), pressAsk, arrived, askAnother, typed(" Thanks."), awayAndBack, async (c) => {
    const found = (await box(c)) as HTMLTextAreaElement;
    await expect(found).toHaveValue(`${RETURNS} Thanks.`);
    await expect(found.selectionEnd - found.selectionStart).toBe(0);
  }),
});

/** Text the date field can't read, after a question was sent with a date: the date is the one it was sent with. */
export const UnreadableDateKept = leaving({
  play: then(typed(RETURNS), picked("01/10/2026"), pressAsk, arrived, askAnother, async (c) => {
    const field = await dateField(c);
    await userEvent.clear(field);
    await userEvent.type(field, "not a date");
    await userEvent.tab();
    await waitFor(() => expect(field).toBeInvalid());
  }, awayAndBack, async (c) => {
    await expect(await dateField(c)).toHaveValue("01/10/2026");
    await expect(await dateField(c)).toBeValid();
  }),
});

/** The same, never sent: the date is today. */
export const UnreadableDateNeverSentKept = leaving({
  play: then(typed(RETURNS), async (c) => {
    const field = await dateField(c);
    await userEvent.type(field, "not a date");
    await userEvent.tab();
    await waitFor(() => expect(field).toBeInvalid());
  }, awayAndBack, async (c) => {
    await expect(await dateField(c)).toHaveValue("");
    await expect(await dateField(c)).toHaveAttribute("placeholder", expect.stringMatching(/^Today, /));
    await expect(await box(c)).toHaveValue(RETURNS);
  }),
});

/** The answer comes while the page is away, and the person comes back to the sign-in panel, then again once signed in. */
export const AnswerArrivedBehindPanel = leaving({
  args: { replies: ["held answer"], signedInOnReturn: false, signInCheck: "yes" },
  play: then(typed(RETURNS), pressAsk, leave, release, comeBack, async (c) => {
    await panel(c, "Sign in to ask");
  }, leave, back, async (c) => expect(await result(c, `Answer to: ${RETURNS}`)).toBeVisible()),
});

/** Typed, then another company: its page starts empty, and so does this one when switched back to. */
export const CompanySwitchedAfterTyping = leaving({
  args: { switcher: true },
  play: then(typed(RETURNS), async (c) => {
    const switcher = await within(c.canvasElement).findByRole("button", { name: "Switch company" });
    await userEvent.click(switcher);
    await within(c.canvasElement).findByText(/Ask Brightwater Labs a question\./);
    await expect(await box(c)).toHaveValue("");
    await userEvent.click(switcher);
    await within(c.canvasElement).findByText(/Ask Halden Goods a question\./);
    await expect(await box(c)).toHaveValue("");
  }),
});
