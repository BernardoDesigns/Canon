/**
 * Sketch round: where the plain words sit once the clause page shows two wordings
 * (docs/sketches/clause-plain-words/sketch.md). Nothing here works.
 * Sketches only: this goes when S1b part 2 is built.
 */
import { Accordion, AccordionItem, AILabel, AILabelContent, Button, InlineNotification, Link, Tag } from "@carbon/react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { AnswerCard } from "../../components/answer/AnswerCard.tsx";
import { longDate } from "../../components/answer/answer.ts";
import answerStyles from "../../components/answer/answer.module.scss";
import clauseStyles from "../../components/clause/clause.module.scss";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { sectionHref } from "../../components/shell/sections.ts";
import { FIXTURE_TENANTS, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { IndexPage } from "../../lib/kb/types.ts";

const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);
const PAGES = fixtures("halden-goods").index.pages;
const CLAUSES = "halden-goods/clauses/";

type Option = 1 | 2 | 3 | 4 | 5 | 6;
type Args = { option: Option; clause: string };

const page = (id: string) => PAGES.find((p) => p.id === id)!;
const plain = (text = "") => text.replace(/\[\[([^\]]+)\]\]/g, (_, id: string) => PAGES.find((x) => x.id === id)?.title ?? id);
const pathOf = (clause: IndexPage) => clause.sources[0]!.split("#")[0]!;
const conflictOf = (clause: IndexPage) => PAGES.find((p) => p.type === "conflict" && p.links.includes(clause.id));
const versionsOf = (clause: IndexPage) => {
  const base = clause.id.split("@")[0];
  return PAGES.filter((p) => p.type === "clause" && p.id.split("@")[0] === base);
};

const bare = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{N}-]/gu, "");
/** Which words of `a` are not in `b` at the same place in the sentence. */
function changed(a: string[], b: string[]): boolean[] {
  const rest = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      rest[i]![j] = bare(a[i]!) === bare(b[j]!) ? rest[i + 1]![j + 1]! + 1 : Math.max(rest[i + 1]![j]!, rest[i]![j + 1]!);
  const out = a.map(() => true);
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (bare(a[i]!) === bare(b[j]!)) { out[i] = false; i++; j++; }
    else if (rest[i + 1]![j]! >= rest[i]![j + 1]!) i++;
    else j++;
  }
  return out;
}

const mark = (text: string, key: number) => (
  <mark key={key} style={{ background: "linear-gradient(var(--cds-highlight), var(--cds-highlight)) no-repeat 0 0 / 100% 100%", color: "inherit", textDecoration: "underline", textUnderlineOffset: "0.2em" }}>{text}</mark>
);

/** Versions: word by word. Sources: the two values the conflict's title names. */
function Marked({ text, other, conflict }: { text: string; other: string; conflict?: IndexPage }) {
  if (conflict) {
    const value = conflict.title.split(":")[1]?.split(" vs ").map((v) => v.trim()).find((v) => text.includes(v));
    if (!value) return <>{text}</>;
    const [before, after] = text.split(value);
    return <>{before}{mark(value, 0)}{after}</>;
  }
  const words = text.split(" ");
  const runs: { text: string; on: boolean }[] = [];
  changed(words, other.split(" ")).forEach((on, i) => {
    const last = runs.at(-1);
    if (last?.on === on) last.text += ` ${words[i]}`;
    else runs.push({ text: words[i]!, on });
  });
  return <>{runs.map((run, i) => <span key={i}>{i > 0 && " "}{run.on ? mark(run.text, i) : run.text}</span>)}</>;
}

/** The evidence under a lead: a heading that groups the quote and the other wording. */
const Evidence = ({ children }: { children: React.ReactNode }) => (
  <section className="sk-evidence" style={{ display: "flex", flexDirection: "column", gap: "var(--canon-space-stack)" }}>
    <h2 className={answerStyles.title}>The evidence</h2>
    {children}
  </section>
);

function Plain({ clause, heading = "In plain words", lead = false }: { clause: IndexPage; heading?: string; lead?: boolean }) {
  return (
    <section style={lead ? { borderInlineStart: "3px solid var(--cds-border-interactive)", paddingInlineStart: "var(--canon-space-block)" } : undefined}>
      <div className={answerStyles.partHead}>
        <span className={answerStyles.label}>{heading}</span>
        <AILabel className={answerStyles.aiLabel} textLabel="How this was made" align="bottom-end" autoAlign={false} size="mini">
          <AILabelContent><p>Written by AI from the quote.</p></AILabelContent>
        </AILabel>
      </div>
      <p className={answerStyles.reading} style={lead ? { fontSize: "var(--cds-heading-03-font-size, 1.25rem)", lineHeight: 1.4 } : undefined}>{plain(clause.summary)}</p>
    </section>
  );
}

/** One wording: its label, its words with the differences marked, its caption. */
function Wording({ it, vs, label, here, conflict, children }: { it: IndexPage; vs: IndexPage; label: string; here: boolean; conflict?: IndexPage; children?: React.ReactNode }) {
  const name = conflict ? it.title : `Version ${it.version}`;
  return (
    <figure className={answerStyles.quote}>
      <div className={answerStyles.partHead}><span className={answerStyles.label}>{label}</span></div>
      <blockquote className={answerStyles.quoteText}><Marked text={it.quote!} other={vs.quote!} conflict={conflict} /></blockquote>
      <figcaption className={answerStyles.source}>
        {here ? <strong>{name}</strong> : <Link href="#">{name}</Link>}
        <span className={answerStyles.path}>{pathOf(it)}</span>
      </figcaption>
      {children}
    </figure>
  );
}

function Sketch(args: Args) {
  return <AppShell tenants={COMPANIES} tenant="halden-goods"><Body {...args} /></AppShell>;
}

function Body({ option, clause: slug }: Args) {
  const clause = page(CLAUSES + slug);
  const conflict = conflictOf(clause);
  const otherId = conflict?.links.find((id) => id.startsWith(CLAUSES) && id !== clause.id);
  const other = otherId ? page(otherId) : versionsOf(clause).find((v) => v.id !== clause.id)!;
  const otherLabel = otherId ? "Another source" : other.version! < clause.version! ? `Earlier version, until ${longDate(other.effective_to!)}` : `Newer version, from ${longDate(other.effective_from!)}`;
  const newer = !otherId && other.version! > clause.version!;

  const quote = <Wording it={clause} vs={other} label="Quoted from source" here conflict={conflict} />;
  const compare = <Wording it={other} vs={clause} label={otherLabel} here={false} conflict={conflict} />;

  return (
    <>
      <article className={clauseStyles.page} aria-label={clause.title}>
        <Link href="#">Back to your answer</Link>
        <header className={clauseStyles.head}>
          <h1 className={clauseStyles.title}>{clause.title}</h1>
          <span className={answerStyles.asOf}>
            <Tag type={clause.effective_to ? "outline" : "green"}>{clause.effective_to ? "Not in force" : "In force"}</Tag>{" "}
            {clause.effective_to ? `Ended ${longDate(clause.effective_to)}` : `Since ${longDate(clause.effective_from!)}`}
          </span>
        </header>
        {option === 6 && <Plain clause={clause} lead />}
        {newer && <InlineNotification className={answerStyles.marker} kind="warning" lowContrast hideCloseButton title="This version is no longer in force" subtitle={`Version ${other.version} replaced it on ${longDate(other.effective_from!)}.`} />}
        {conflict && <InlineNotification className={answerStyles.marker} kind="warning" lowContrast hideCloseButton title="Another source disagrees" subtitle={conflict.title} />}

        {option === 1 && <>{quote}{compare}<Plain clause={clause} /></>}
        {option === 2 && <>{quote}<Plain clause={clause} />{compare}</>}
        {option === 3 && (
          <>
            <Wording it={clause} vs={other} label="Quoted from source" here conflict={conflict}><Plain clause={clause} /></Wording>
            <Wording it={other} vs={clause} label={otherLabel} here={false} conflict={conflict}><Plain clause={other} /></Wording>
          </>
        )}
        {option === 4 && (
          <>
            {quote}
            <Accordion align="start" size="md">
              <AccordionItem title="In plain words, written by AI"><Plain clause={clause} heading="Summary" /></AccordionItem>
            </Accordion>
            {compare}
          </>
        )}
        {option === 5 && <><Plain clause={clause} lead /><Evidence>{quote}{compare}</Evidence></>}
        {option === 6 && <Evidence>{quote}{compare}</Evidence>}
        <div className={clauseStyles.fact}>
          <span className={answerStyles.label}>Policy</span>
          <span className={answerStyles.asOf}>{page(clause.policy!).title}</span>
        </div>
      </article>
    </>
  );
}

type MotionArgs = {
  motion: "none" | "marks" | "evidence" | "panel";
  clause: string;
  duration: number;
  delay: number;
  easing: string;
  distance: number;
};

const EASINGS = ["cubic-bezier(0.2, 0, 0.38, 0.9)", "cubic-bezier(0, 0, 0.38, 0.9)", "ease-out", "linear"];

/** Motion round for opt-6. Every value is a control, shown in the corner. Reduced motion turns it all off. */
function Motion({ motion, clause, duration, delay, easing, distance }: MotionArgs) {
  const [run, setRun] = useState(0);
  const answer = fixtures("halden-goods").answers.find((a) => a.answer.citations.some((c) => c.clause_id === CLAUSES + clause))?.answer;
  const vars = { "--d": `${duration}ms`, "--delay": `${delay}ms`, "--e": easing, "--dist": `${distance}px` } as React.CSSProperties;
  return (
    <div key={run} style={vars} className={`mv-${motion}`}>
      <style>{`
        @keyframes mv-mark { from { background-size: 0% 100%; } to { background-size: 100% 100%; } }
        @keyframes mv-rise { from { opacity: 0; transform: translateY(var(--dist)); } to { opacity: 1; transform: none; } }
        @keyframes mv-slide { from { transform: translateX(100%); } to { transform: none; } }
        .mv-marks mark { animation: mv-mark var(--d) var(--e) var(--delay) both; }
        .mv-evidence .sk-evidence { animation: mv-rise var(--d) var(--e) var(--delay) both; }
        .mv-sheet { position: fixed; inset: 3rem 0 0 auto; inline-size: 30rem; max-inline-size: 100%; overflow: auto; padding: var(--canon-space-stack); background: var(--canon-color-page); border-inline-start: 1px solid var(--canon-color-structural-border); z-index: 1; animation: mv-slide var(--d) var(--e) var(--delay) both; }
        @media (min-width: 66rem) { .mv-under { margin-inline-end: 30rem; } }
        .mv-knobs { position: fixed; inset: auto auto 1rem 1rem; z-index: 2; display: flex; gap: 0.5rem; align-items: center; padding: 0.25rem 0.5rem; background: var(--canon-color-page); border: 1px solid var(--canon-color-structural-border); font: 12px/1.4 var(--cds-code-01-font-family, monospace); }
        @media (prefers-reduced-motion: reduce) { .mv-marks mark, .mv-evidence .sk-evidence, .mv-sheet { animation: none; } }
      `}</style>
      <AppShell tenants={COMPANIES} tenant="halden-goods">
        {motion === "panel" && answer ? (
          <>
            <div className="mv-under"><AnswerCard answer={answer} today="2026-11-22" /></div>
            <aside className="mv-sheet" aria-label="Clause"><Body option={6} clause={clause} /></aside>
          </>
        ) : (
          <Body option={6} clause={clause} />
        )}
      </AppShell>
      <div className="mv-knobs" aria-hidden>
        <span>{motion} · {duration}ms · delay {delay}ms · {distance}px · {easing}</span>
        <Button kind="ghost" size="sm" onClick={() => setRun((n) => n + 1)}>Replay</Button>
      </div>
    </div>
  );
}

const meta: Meta<typeof Sketch> ={ title: "Sketches/Plain words", component: Sketch, parameters: { layout: "fullscreen" } };
export default meta;
type Story = StoryObj<typeof Sketch>;

const at = (option: Option, clause: string): Story => ({
  args: { option, clause },
  parameters: { kb: { tenant: "halden-goods" }, nextjs: { appDirectory: true, navigation: { pathname: sectionHref("halden-goods", "wiki") } } },
});

export const Opt1Versions = at(1, "returns-window@v2");
export const Opt1Sources = at(1, "refund-timing-shipping@v1");
export const Opt2Versions = at(2, "returns-window@v2");
export const Opt2Sources = at(2, "refund-timing-shipping@v1");
export const Opt3Versions = at(3, "returns-window@v2");
export const Opt3Sources = at(3, "refund-timing-shipping@v1");
export const Opt4Versions = at(4, "returns-window@v2");
export const Opt4Sources = at(4, "refund-timing-shipping@v1");
export const Opt5Versions = at(5, "returns-window@v2");
export const Opt5Sources = at(5, "refund-timing-shipping@v1");
export const Opt6Versions = at(6, "returns-window@v2");
export const Opt6Sources = at(6, "refund-timing-shipping@v1");

const motionAt = (motion: MotionArgs["motion"], duration: number, delay: number, distance = 0): StoryObj<typeof Motion> => ({
  render: (args) => <Motion {...args} />,
  args: { motion, clause: "returns-window@v2", duration, delay, easing: EASINGS[0]!, distance },
  argTypes: {
    motion: { control: "select", options: ["none", "marks", "evidence", "panel"] },
    clause: { control: "select", options: ["returns-window@v2", "returns-window@v1", "refund-timing-shipping@v1"] },
    duration: { control: { type: "range", min: 0, max: 1200, step: 10 } },
    delay: { control: { type: "range", min: 0, max: 1200, step: 10 } },
    distance: { control: { type: "range", min: 0, max: 48, step: 2 } },
    easing: { control: "select", options: EASINGS },
  },
  parameters: { kb: { tenant: "halden-goods" }, nextjs: { appDirectory: true, navigation: { pathname: sectionHref("halden-goods", "wiki") } } },
});

export const MotionNone = motionAt("none", 0, 0);
export const MotionMarks = motionAt("marks", 400, 300);
export const MotionEvidence = motionAt("evidence", 240, 150, 16);
export const MotionPanel = motionAt("panel", 240, 0);
