/**
 * Sketch round: where the plain words sit once the clause page shows two wordings
 * (docs/sketches/clause-plain-words/sketch.md). Nothing here works.
 * Sketches only: this goes when S1b part 2 is built.
 */
import { Accordion, AccordionItem, AILabel, AILabelContent, InlineNotification, Link, Tag } from "@carbon/react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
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
  <mark key={key} style={{ background: "var(--cds-highlight)", color: "inherit", textDecoration: "underline", textUnderlineOffset: "0.2em" }}>{text}</mark>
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
  <section style={{ display: "flex", flexDirection: "column", gap: "var(--canon-space-stack)" }}>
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

function Sketch({ option, clause: slug }: Args) {
  const clause = page(CLAUSES + slug);
  const conflict = conflictOf(clause);
  const otherId = conflict?.links.find((id) => id.startsWith(CLAUSES) && id !== clause.id);
  const other = otherId ? page(otherId) : versionsOf(clause).find((v) => v.id !== clause.id)!;
  const otherLabel = otherId ? "Another source" : other.version! < clause.version! ? `Earlier version, until ${longDate(other.effective_to!)}` : `Newer version, from ${longDate(other.effective_from!)}`;
  const newer = !otherId && other.version! > clause.version!;

  const quote = <Wording it={clause} vs={other} label="Quoted from source" here conflict={conflict} />;
  const compare = <Wording it={other} vs={clause} label={otherLabel} here={false} conflict={conflict} />;

  return (
    <AppShell tenants={COMPANIES} tenant="halden-goods">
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
    </AppShell>
  );
}

const meta: Meta<typeof Sketch> = { title: "Sketches/Plain words", component: Sketch, parameters: { layout: "fullscreen" } };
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
