/**
 * Sketch round: signing in and not on the list (docs/sketches/signing-in/sketch.md).
 * The buttons do nothing. Sketches only: this goes when S4b-2b is built.
 */
import { Button, InlineNotification, Tile } from "@carbon/react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ReactNode } from "react";
import answer from "../../components/answer/answer.module.scss";
import { CopyForHuman } from "../../components/answer/CopyForHuman.tsx";
import live from "../../components/ask/live.module.scss";
import { failureHandoff } from "../../components/ask/outcome.ts";
import { askIt, Hide, Into, parameters, QUESTION, Scene, TODAY, type Failed } from "./scene.tsx";

const SIGNED_OUT: Failed = { status: 401, state: "signed_out", error: "Sign in to use live answers." };
const NOT_ALLOWED: Failed = { status: 403, state: "not_allowed", error: "This account isn't on the list for live answers." };

const meta: Meta = { title: "Sketches/Signing in", parameters };
export default meta;
type Story = StoryObj;

const copy = (why: string) => <CopyForHuman text={failureHandoff(QUESTION, TODAY, why)} contents="the question, its date and what happened" />;
const result = `.${answer.result}`;
const form = `.${live.form}`;
const formActions = `${form} > .${answer.actions}`;
const cardActions = `article > .${answer.actions}`;

/** opt-1: one panel takes the place of the box. */
function Panel({ title, text, question, children }: { title: string; text: string; question?: string; children: ReactNode }) {
  return (
    <>
      <Hide find={form} />
      <Hide find={result} />
      <Into find={`.${live.intro}`} at="afterend">
        <Tile>
          <div className={answer.card}>
            <div className={answer.head}>
              <h2 className={answer.title}>{title}</h2>
              <p className={answer.reading}>{text}</p>
            </div>
            {question && (
              <div>
                <p className={answer.label}>Your question</p>
                <p className={answer.reading}>{question}</p>
              </div>
            )}
            <div className={answer.actions}>{children}</div>
          </div>
        </Tile>
      </Into>
    </>
  );
}

export const Opt1SignedOut: Story = {
  render: () => (
    <Scene>
      <Panel title="Sign in to ask" text="Live answers are for people on Canon's list. You'll come back to this page.">
        <Button size="lg">Sign in</Button>
      </Panel>
    </Scene>
  ),
};

export const Opt1SessionEnded: Story = {
  render: () => (
    <Scene reply={SIGNED_OUT}>
      <Panel title="Sign in to get your answer" text="You were signed out, so this wasn't answered. It will be in the box when you come back." question={QUESTION}>
        <Button size="lg">Sign in</Button>
        {copy(SIGNED_OUT.error)}
      </Panel>
    </Scene>
  ),
  play: askIt,
};

export const Opt1NotOnTheList: Story = {
  render: () => (
    <Scene reply={NOT_ALLOWED}>
      <Panel title="This account isn't on the list" text="Use an account that is, or pass your question to a person." question={QUESTION}>
        <Button size="lg">Use another account</Button>
        {copy(NOT_ALLOWED.error)}
      </Panel>
    </Scene>
  ),
  play: askIt,
};

/** opt-2: the box stays, and the button under it changes. */
function AtTheBox({ title, text, children }: { title?: string; text: string; children: ReactNode }) {
  return (
    <>
      <Hide find={formActions} />
      <Hide find={result} />
      <Into find={formActions} at="beforebegin">
        {title && (
          <InlineNotification className={answer.marker} style={{ inlineSize: "100%" }} kind="warning" lowContrast hideCloseButton title={title} subtitle={text} />
        )}
        {/* Not the real row's class, which is hidden here. */}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: "var(--canon-space-control-gap)" }}>{children}</div>
        {!title && <p className={live.meta}>{text}</p>}
      </Into>
    </>
  );
}

export const Opt2SignedOut: Story = {
  render: () => (
    <Scene>
      <AtTheBox text="You can type your question first. It will be here when you come back.">
        <Button size="lg">Sign in to ask</Button>
      </AtTheBox>
    </Scene>
  ),
};

export const Opt2SessionEnded: Story = {
  render: () => (
    <Scene reply={SIGNED_OUT}>
      <AtTheBox title="You were signed out" text="Your question wasn't answered. It will be here when you come back.">
        <Button size="lg">Sign in to ask</Button>
        {copy(SIGNED_OUT.error)}
      </AtTheBox>
    </Scene>
  ),
  play: askIt,
};

export const Opt2NotOnTheList: Story = {
  render: () => (
    <Scene reply={NOT_ALLOWED}>
      <AtTheBox title="This account isn't on the list" text="Use an account that is, or pass your question to a person.">
        <Button size="lg">Use another account</Button>
        {copy(NOT_ALLOWED.error)}
      </AtTheBox>
    </Scene>
  ),
  play: askIt,
};

/** opt-3: nothing changes until Ask is pressed, then the real failure card gains one button. */
export const Opt3SignedOut: Story = { render: () => <Scene /> };

export const Opt3SessionEnded: Story = {
  render: () => (
    <Scene reply={SIGNED_OUT}>
      <Into find={cardActions} at="afterbegin">
        <Button size="lg">Sign in</Button>
      </Into>
    </Scene>
  ),
  play: askIt,
};

export const Opt3NotOnTheList: Story = {
  render: () => (
    <Scene reply={NOT_ALLOWED}>
      <Into find={cardActions} at="afterbegin">
        <Button size="lg">Use another account</Button>
      </Into>
    </Scene>
  ),
  play: askIt,
};
