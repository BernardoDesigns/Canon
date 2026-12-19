/**
 * Sketch round: the daily limit and failures (docs/sketches/limits-and-failures/sketch.md).
 * The card, its message, "Ask again", "Reload page" and "Copy for a person" are the real
 * ones. Sketches only: this goes when S4b-2b is built.
 */
import { Button, InlineNotification } from "@carbon/react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import answer from "../../components/answer/answer.module.scss";
import { CopyForHuman } from "../../components/answer/CopyForHuman.tsx";
import live from "../../components/ask/live.module.scss";
import { failureHandoff } from "../../components/ask/outcome.ts";
import { RELOAD, RetryButton } from "../../components/ask/RetryButton.tsx";
import { askIt, Hide, Into, parameters, QUESTION, Scene, TODAY, type Failed } from "./scene.tsx";

const SERVER_ERROR: Failed = { status: 502, state: "server_error", error: "Canon couldn't answer this question." };
const LIMIT: Failed = { status: 429, state: "limit_reached", error: "You've asked 25 questions today, the daily limit. It resets at midnight UTC." };
/** What the API client makes of a reply that isn't Canon's. */
const UNKNOWN: Failed = { status: 404, state: "bad_request", error: "Unexpected response (404)" };

const meta: Meta = { title: "Sketches/Limits and failures", parameters };
export default meta;
type Story = StoryObj;

const formActions = `.${live.form} > .${answer.actions}`;
const card = "article";
const message = `${card} .cds--inline-notification__subtitle`;

/** Midnight UTC after the sketches' day, in the reader's own time. */
const resets = new Intl.DateTimeFormat("en-US", { timeStyle: "short" }).format(Date.parse("2026-11-23T00:00:00Z"));

/** "Reload page", the real button, first in the real card's row. */
const Reload = () => (
  <Into find={`${card} > .${answer.actions}`} at="afterbegin">
    <RetryButton failure={{ why: "", canAskAgain: false, at: 0, waitSeconds: 0, ended: true }} waiting={false} onRetry={() => {}} action={RELOAD} acting={RELOAD} />
  </Into>
);

/** opt-1 and opt-3: one more sentence in the card's message. */
const Sentence = ({ children }: { children: string }) => (
  <Into find={message} at="beforeend">
    {/* A plain space would collapse at the start of the new part. */}
    {`\u00a0${children}`}
  </Into>
);

/** opt-2: short facts under the message. */
const Facts = ({ facts }: { facts: [string, string][] }) => (
  <Into find={`${card} > .cds--inline-notification`} at="afterend">
    <dl className={answer.facts}>
      {facts.map(([name, value]) => (
        <div key={name}>
          <dt className={answer.label}>{name}</dt>
          <dd className={answer.reading}>{value}</dd>
        </div>
      ))}
    </dl>
  </Into>
);

const NOT_USED = "This attempt didn't use up a question.";
const MAY_COUNT = "This attempt may still count as a question.";

export const Opt1ServerError: Story = { render: () => <Scene reply={SERVER_ERROR}><Sentence>{NOT_USED}</Sentence></Scene>, play: askIt };
export const Opt1DailyLimit: Story = { render: () => <Scene reply={LIMIT}><Sentence>{`You can ask again at ${resets} your time (midnight UTC).`}</Sentence></Scene>, play: askIt };
export const Opt1UnknownError: Story = {
  render: () => (
    <Scene reply={UNKNOWN}>
      <Sentence>{MAY_COUNT}</Sentence>
      <Reload />
    </Scene>
  ),
  play: askIt,
};

export const Opt2ServerError: Story = {
  render: () => <Scene reply={SERVER_ERROR}><Facts facts={[["Today's questions", "This attempt didn't count"]]} /></Scene>,
  play: askIt,
};
export const Opt2DailyLimit: Story = {
  render: () => (
    <Scene reply={LIMIT}>
      <Facts facts={[["Today's questions", "25 of 25 used"], ["You can ask again", `${resets} your time (midnight UTC)`]]} />
    </Scene>
  ),
  play: askIt,
};
export const Opt2UnknownError: Story = {
  render: () => (
    <Scene reply={UNKNOWN}>
      <Facts facts={[["Today's questions", "This attempt may still count"]]} />
      <Reload />
    </Scene>
  ),
  play: askIt,
};

export const Opt3ServerError: Story = Opt1ServerError;
/** The limit is about the day, not this question, so it sits at the box and there is no card. */
export const Opt3DailyLimit: Story = {
  render: () => (
    <Scene reply={LIMIT}>
      <Hide find={formActions} />
      <Hide find={`.${answer.result}`} />
      <Into find={formActions} at="beforebegin">
        <InlineNotification
          className={answer.marker}
          style={{ inlineSize: "100%" }}
          kind="warning"
          lowContrast
          hideCloseButton
          title="You've asked today's 25 questions"
          subtitle={`You can ask again at ${resets} your time (midnight UTC). Your question stays here until then.`}
        />
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: "var(--canon-space-control-gap)" }}>
          <Button size="lg" className={`cds--btn--disabled ${answer.disabled}`} aria-disabled>
            Ask
          </Button>
          <CopyForHuman text={failureHandoff(QUESTION, TODAY, LIMIT.error)} contents="the question, its date and what happened" />
        </div>
      </Into>
    </Scene>
  ),
  play: askIt,
};
export const Opt3UnknownError: Story = Opt1UnknownError;
