/**
 * Sketch round: the clause page someone opens from a quote on an answer
 * (docs/sketches/clause-page/sketch.md). Nothing here works.
 * Sketches only: this goes when S1 is built.
 */
import { AILabel, AILabelContent, Button, InlineNotification, Link, Tag } from "@carbon/react";
import { ArrowLeft, Close } from "@carbon/icons-react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { CSSProperties, ReactNode } from "react";
import { AnswerCard } from "../../components/answer/AnswerCard.tsx";
import { longDate } from "../../components/answer/answer.ts";
import answerStyles from "../../components/answer/answer.module.scss";
import { DemoAsk } from "../../components/ask/DemoAsk.tsx";
import demoStyles from "../../components/ask/demo.module.scss";
import { AskKeepProvider } from "../../components/providers/AskKeepProvider.tsx";
import { AppShell } from "../../components/shell/AppShell.tsx";
import { sectionHref } from "../../components/shell/sections.ts";
import shellStyles from "../../components/shell/shell.module.scss";
import { FIXTURE_TENANTS, fixtures } from "../../lib/kb/fixtures/index.ts";
import type { IndexPage } from "../../lib/kb/types.ts";

const COMPANIES = FIXTURE_TENANTS.map((id) => fixtures(id).tenant);
const DATA = fixtures("halden-goods");
const PAGES = DATA.index.pages;
const TODAY = "2026-11-22";
const CLAUSES = "halden-goods/clauses/";

type Args = { option: 1 | 2 | 3 | 4 | 5; clause: string; marked?: boolean };

const page = (id: string) => PAGES.find((p) => p.id === id)!;
/** A page's title where its id was, so no raw id shows. */
const plain = (text = "") => text.replace(/\[\[([^\]]+)\]\]/g, (_, id: string) => {
  const p = PAGES.find((x) => x.id === id);
  return p ? `${p.title}${p.version && p.version > 1 ? ` (version ${p.version})` : ""}` : id;
});
const sourceOf = (clause: IndexPage) => {
  const path = clause.sources[0]!.split("#")[0]!;
  return { path, title: PAGES.find((p) => p.type === "source" && p.sources[0] === path)!.title };
};
const versionsOf = (clause: IndexPage) => {
  const base = clause.id.split("@")[0];
  return PAGES.filter((p) => p.type === "clause" && p.id.split("@")[0] === base).sort((a, b) => b.version! - a.version!);
};
const conflictOf = (clause: IndexPage) => PAGES.find((p) => p.type === "conflict" && p.links.includes(clause.id));

const column: CSSProperties = { display: "flex", flexDirection: "column", gap: "var(--canon-space-block)" };
const tight: CSSProperties = { display: "flex", flexDirection: "column", gap: "var(--canon-space-inline)", alignItems: "flex-start" };

function Title({ clause, as: Heading = "h1" }: { clause: IndexPage; as?: "h1" | "h2" }) {
  return (
    <div style={tight}>
      <Heading className={Heading === "h1" ? shellStyles.emptyTitle : answerStyles.title}>{clause.title}</Heading>
      <InForce clause={clause} />
    </div>
  );
}

function InForce({ clause }: { clause: IndexPage }) {
  return clause.effective_to ? (
    <span className={answerStyles.asOf}>
      <Tag type="outline" style={{ marginInlineStart: 0 }}>Not in force</Tag> Ended {longDate(clause.effective_to)}
    </span>
  ) : (
    <span className={answerStyles.asOf}>
      <Tag type="green" style={{ marginInlineStart: 0 }}>In force</Tag> Since {longDate(clause.effective_from!)}
    </span>
  );
}

function Quote({ clause }: { clause: IndexPage }) {
  return (
    <figure className={answerStyles.quote}>
      <div className={answerStyles.partHead}><span className={answerStyles.label}>Quoted from source</span></div>
      <blockquote className={answerStyles.quoteText}>{clause.quote}</blockquote>
    </figure>
  );
}

function Summary({ clause }: { clause: IndexPage }) {
  return (
    <section>
      <div className={answerStyles.partHead}>
        <span className={answerStyles.label}>In plain words</span>
        <AILabel className={answerStyles.aiLabel} textLabel="How this was made" align="bottom-end" autoAlign={false} size="mini">
          <AILabelContent><p>Written by AI from the quote.</p></AILabelContent>
        </AILabel>
      </div>
      <p className={answerStyles.reading}>{plain(clause.summary)}</p>
    </section>
  );
}

/** What a reader must not miss: the rule ended, or another source disagrees. */
function Warnings({ clause }: { clause: IndexPage }) {
  const conflict = conflictOf(clause);
  const newer = versionsOf(clause).find((v) => v.supersedes === clause.id);
  return (
    <>
      {newer && (
        <InlineNotification className={answerStyles.marker} kind="warning" lowContrast hideCloseButton title="This version is no longer in force" subtitle={`Version ${newer.version} replaced it on ${longDate(newer.effective_from!)}.`} />
      )}
      {conflict && (
        <InlineNotification className={answerStyles.marker} kind="warning" lowContrast hideCloseButton title="Another source disagrees" subtitle={conflict.title} />
      )}
    </>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={tight}>
      <span className={answerStyles.label}>{label}</span>
      {children}
    </div>
  );
}

/** opt-5: the wording this clause should be read against, in full: the other source's, or the version before or after. */
function Beside({ clause }: { clause: IndexPage }) {
  const otherId = conflictOf(clause)?.links.find((id) => id.startsWith(CLAUSES) && id !== clause.id);
  const version = versionsOf(clause).find((v) => v.id !== clause.id);
  const other = otherId ? page(otherId) : version;
  if (!other) return null;
  const label = otherId ? "The other source says" : other.version! > clause.version! ? "What it says now" : "What it said before";
  const dates = other.effective_to ? `${longDate(other.effective_from!)} to ${longDate(other.effective_to)}` : `In force since ${longDate(other.effective_from!)}`;
  return (
    <figure className={answerStyles.quote}>
      <div className={answerStyles.partHead}><span className={answerStyles.label}>{label}</span></div>
      <blockquote className={answerStyles.quoteText}>{other.quote}</blockquote>
      <figcaption className={answerStyles.source}>
        <Link href="#">{otherId ? other.title : `Version ${other.version}`}</Link>
        <span className={answerStyles.age}>{dates}</span>
        <span className={answerStyles.path}>{sourceOf(other).path}</span>
      </figcaption>
    </figure>
  );
}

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

/** The quote, with what differs from the other wording marked. Two versions: word by word. Two sources: the two values the conflict's title names. */
function Marked({ text, other, conflict }: { text: string; other: string; conflict?: IndexPage }) {
  const mark = (part: string, key: number) => (
    <mark key={key} style={{ background: "var(--cds-highlight)", color: "inherit", textDecoration: "underline", textUnderlineOffset: "0.2em" }}>{part}</mark>
  );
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

/** opt-5 as the owner settled it: the two wordings stacked at every width, with the differences marked. */
function Compare({ clause }: { clause: IndexPage }) {
  const conflict = conflictOf(clause);
  const otherId = conflict?.links.find((id) => id.startsWith(CLAUSES) && id !== clause.id);
  const other = otherId ? page(otherId) : versionsOf(clause).find((v) => v.id !== clause.id)!;
  const otherLabel = otherId ? "The other source says" : other.version! > clause.version! ? "What it says now" : "What it said before";
  const sides = [{ it: clause, vs: other, label: "Quoted from source" }, { it: other, vs: clause, label: otherLabel }];
  return (
    <div className="sk-compare">
      {sides.map(({ it, vs, label }) => (
        <figure key={it.id} className={answerStyles.quote}>
          <div className={answerStyles.partHead}><span className={answerStyles.label}>{label}</span></div>
          <blockquote className={answerStyles.quoteText}><Marked text={it.quote!} other={vs.quote!} conflict={conflict} /></blockquote>
          <figcaption className={answerStyles.source}>
            {it === clause ? <strong>{otherId ? it.title : `Version ${it.version}`}</strong> : <Link href="#">{otherId ? it.title : `Version ${it.version}`}</Link>}
            <span className={answerStyles.age}>{it.effective_to ? `${longDate(it.effective_from!)} to ${longDate(it.effective_to)}` : `In force since ${longDate(it.effective_from!)}`}</span>
            <span className={answerStyles.path}>{sourceOf(it).path}</span>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

/** `beside`: opt-5 already shows the other source's words, so its link isn't repeated here. */
function Facts({ clause, beside = false, marked = false }: { clause: IndexPage; beside?: boolean; marked?: boolean }) {
  const source = sourceOf(clause);
  const policy = <Fact label="Policy"><span className={answerStyles.asOf}>{page(clause.policy!).title}</span></Fact>;
  // Each compared wording says its own document and dates, so they aren't repeated here.
  if (marked) return policy;
  const conflict = beside ? undefined : conflictOf(clause);
  const other = conflict?.links.find((id) => id.startsWith(CLAUSES) && id !== clause.id);
  return (
    <>
      <Fact label="Source">
        <span className={answerStyles.asOf}>{source.title}</span>
        <span className={answerStyles.path} style={{ overflowWrap: "anywhere" }}>{source.path}</span>
      </Fact>
      {conflict && other && (
        <Fact label="Disagrees with">
          <Link href="#">{page(other).title}</Link>
          <Link href="#">Compare the two</Link>
        </Fact>
      )}
      <Fact label="Versions">
        {versionsOf(clause).map((v) => {
          const dates = v.effective_to ? `${longDate(v.effective_from!)} to ${longDate(v.effective_to)}` : `${longDate(v.effective_from!)} to now`;
          return (
            <span key={v.id} className={answerStyles.asOf}>
              {v.id === clause.id ? <strong>Version {v.version}, this page</strong> : <Link href="#">Version {v.version}</Link>}
              <br />
              <span className={answerStyles.age}>{dates}</span>
            </span>
          );
        })}
      </Fact>
      {policy}
    </>
  );
}

const Back = () => <Link href="#" renderIcon={undefined}><ArrowLeft style={{ marginInlineEnd: "var(--canon-space-inline)" }} />Back to your answer</Link>;

function Sketch({ option, clause: slug, marked = false }: Args) {
  const clause = page(CLAUSES + slug);
  const answer = DATA.answers.find((a) => a.answer.citations.some((c) => c.clause_id === clause.id))!.answer;
  return (
    <AppShell tenants={COMPANIES} tenant="halden-goods">
      <style>{`
        .sk-two { display: grid; gap: var(--canon-space-section); }
        .sk-aside { display: flex; flex-direction: column; gap: var(--canon-space-block); }
        .sk-panel { position: fixed; inset: 3rem 0 0 auto; inline-size: 30rem; max-inline-size: 100%; overflow: auto; padding: var(--canon-space-stack); background: var(--canon-color-page); border-inline-start: 1px solid var(--canon-color-structural-border); z-index: 1; }
        @media (min-width: 66rem) {
          .sk-two { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); }
          .sk-aside { border-inline-start: 1px solid var(--canon-color-divider); padding-inline-start: var(--canon-space-block); }
          .sk-under { margin-inline-end: 30rem; }
          .sk-phone { display: none !important; }
        }
        .sk-panel > * { flex-shrink: 0; }
        .sk-compare { display: grid; gap: var(--canon-space-stack); }
        .sk-compare > * { min-inline-size: 0; overflow-wrap: anywhere; }        @media (max-width: 65.99rem) { .sk-desktop { display: none; } }
      `}</style>
      {option === 1 && (
        <article style={{ ...column, maxInlineSize: "40rem" }}>
          <Back />
          <Title clause={clause} />
          <Warnings clause={clause} />
          <Quote clause={clause} />
          <Summary clause={clause} />
          <Facts clause={clause} />
        </article>
      )}
      {(option === 2 || option > 3) && (
        <article style={column} className={option > 3 ? "sk-phone" : undefined}>
          <Back />
          <div className="sk-two">
            <div style={column}>
              <Title clause={clause} />
              <Warnings clause={clause} />
              {marked ? <Compare clause={clause} /> : <Quote clause={clause} />}
              {option === 5 && !marked && <Beside clause={clause} />}
              <Summary clause={clause} />
            </div>
            <aside className="sk-aside" aria-label="About this clause"><Facts clause={clause} beside={option === 5} marked={marked} /></aside>
          </div>
        </article>
      )}
      {option >= 3 && (
        <div className={option > 3 ? "sk-desktop" : undefined}>
          <div className="sk-under"><AnswerCard answer={answer} today={TODAY} /></div>
          <aside className="sk-panel" aria-label={clause.title} style={column}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <Title clause={clause} as="h2" />
              <Button kind="ghost" size="md" hasIconOnly renderIcon={Close} iconDescription="Close" tooltipPosition="left" />
            </div>
            <Warnings clause={clause} />
            {marked ? <Compare clause={clause} /> : <Quote clause={clause} />}
            {option === 5 && !marked && <Beside clause={clause} />}
            <Summary clause={clause} />
            <Facts clause={clause} beside={option === 5} marked={marked} />
          </aside>
        </div>
      )}
    </AppShell>
  );
}

/** The settled panel over the read-only demo, whose list of questions is one more column. `list`: what the list does while the panel is open. */
function OnDemo({ list }: { list: "squeeze" | "hide" }) {
  const clause = page(`${CLAUSES}refund-timing-terms@v1`);
  return (
    <AppShell tenants={COMPANIES} tenant="halden-goods">
      <style>{`
        .sk-panel { position: fixed; inset: 3rem 0 0 auto; inline-size: 30rem; overflow: auto; padding: var(--canon-space-stack); background: var(--canon-color-page); border-inline-start: 1px solid var(--canon-color-structural-border); z-index: 1; }
        .sk-panel > * { flex-shrink: 0; }
        .sk-compare { display: grid; gap: var(--canon-space-stack); }
        .sk-under { margin-inline-end: 30rem; }
        ${list === "hide" ? `.sk-under .${demoStyles.columns} { grid-template-columns: minmax(0, 1fr); } .sk-under .${demoStyles.columns} > :first-child { display: none; }` : ""}
      `}</style>
      <div className="sk-under">
        <AskKeepProvider company="halden-goods"><DemoAsk company={DATA.tenant} companies={COMPANIES} today={TODAY} /></AskKeepProvider>
      </div>
      <aside className="sk-panel" aria-label={clause.title} style={column}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <Title clause={clause} as="h2" />
          <Button kind="ghost" size="md" hasIconOnly renderIcon={Close} iconDescription="Close" tooltipPosition="left" />
        </div>
        <Warnings clause={clause} />
        <Compare clause={clause} />
        <Summary clause={clause} />
        <Facts clause={clause} marked />
      </aside>
    </AppShell>
  );
}

const meta: Meta<typeof Sketch> = { title: "Sketches/Clause page", component: Sketch, parameters: { layout: "fullscreen" } };
export default meta;
type Story = StoryObj<typeof Sketch>;

const at = (option: Args["option"], clause: string, marked = false): Story => ({
  args: { option, clause, marked },
  parameters: {
    kb: { tenant: "halden-goods" },
    nextjs: { appDirectory: true, navigation: { pathname: sectionHref("halden-goods", option >= 3 ? "ask" : "wiki") } },
  },
});

export const Opt1Current = at(1, "returns-window@v2");
export const Opt1Replaced = at(1, "returns-window@v1");
export const Opt1Conflict = at(1, "refund-timing-terms@v1");
export const Opt2Current = at(2, "returns-window@v2");
export const Opt2Replaced = at(2, "returns-window@v1");
export const Opt2Conflict = at(2, "refund-timing-terms@v1");
export const Opt3Current = at(3, "returns-window@v2");
export const Opt3Replaced = at(3, "returns-window@v1");
export const Opt3Conflict = at(3, "refund-timing-terms@v1");
export const Opt4Current = at(4, "returns-window@v2");
export const Opt4Replaced = at(4, "returns-window@v1");
export const Opt4Conflict = at(4, "refund-timing-terms@v1");
export const Opt5Current = at(5, "returns-window@v2");
export const Opt5Replaced = at(5, "returns-window@v1");
export const Opt5Conflict = at(5, "refund-timing-terms@v1");
export const Opt5MarkedCurrent = at(5, "returns-window@v2", true);
export const Opt5MarkedReplaced = at(5, "returns-window@v1", true);
export const Opt5MarkedConflict = at(5, "refund-timing-terms@v1", true);

const onDemo = (list: "squeeze" | "hide"): Story => ({ ...at(5, "refund-timing-terms@v1", true), render: () => <OnDemo list={list} /> });
export const DemoSqueeze = onDemo("squeeze");
export const DemoHide = onDemo("hide");
