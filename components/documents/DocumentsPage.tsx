"use client";
/**
 * The Documents page (docs/specs/documents-page.md): a person adds documents to their own company, watches each one being
 * read, and sees what couldn't be used and why. Its data comes from the client it is handed.
 */
import { Button, FileUploaderDropContainer, InlineNotification, Link as CarbonLink, ProgressBar, SkeletonText } from "@carbon/react";
import { Add, CheckmarkFilled, CircleDash, Document, DocumentPdf, DocumentWordProcessor, ErrorFilled, InProgress, Upload, WarningAltFilled } from "@carbon/icons-react";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import answer from "../answer/answer.module.scss";
import { useAnnouncement } from "../ask/RetryButton.tsx";
import { useAskKeep } from "../providers/AskKeepProvider.tsx";
import { useIsDemo } from "../providers/DemoProvider.tsx";
import { EmptyState } from "../shell/EmptyState.tsx";
import { Link } from "../shell/link.ts";
import { sectionHref, SECTIONS } from "../shell/sections.ts";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { ListFailed } from "../wiki/WikiPage.tsx";
import type { DocumentsClient } from "./client.ts";
import { addingOf, documentsOf, gaveNothing, hasRoom, heldBy, introOf, isBusy, leftOver, MAX_DOCUMENTS, progressOf, readLine, REFUSED, rowOf, type Progress, type Row, type SetupDocument } from "./documents.ts";
import styles from "./documents.module.scss";
import { StartOver } from "./StartOver.tsx";
import { useSetup } from "./useSetup.ts";

const SECTION = SECTIONS.find((s) => s.id === "documents")!;
const LOADING = "Loading your documents";
const NOT_LOADED = "Your documents didn't load";
const PROGRESS = { files: { label: "Sending your documents" }, rest: { label: "Reading your documents" }, samples: addingOf() };
const MAY_READ = "Canon may still be reading.";
const NOTHING = "None of these gave Canon a rule to answer from. Try other documents.";

const MARKS: Record<Row["mark"], typeof CheckmarkFilled> = { waiting: CircleDash, reading: InProgress, read: CheckmarkFilled, disagrees: WarningAltFilled, "not-read": ErrorFilled };

/** `hosted` is a copy of Canon where people's own documents can't be added yet. */
export function DocumentsPage({ company, client, hosted }: { company: TenantOption; client: DocumentsClient; hosted?: boolean }) {
  if (hosted) return <EmptyState section={SECTION} tenantName={company.name} note="Adding your own documents works in a local copy of Canon for now." />;
  return <Documents company={company} client={client} />;
}

function Documents({ company, client }: { company: TenantOption; client: DocumentsClient }) {
  const { setup, filled, failure, looking, sending, refused, unsent, look, read, addSamples, startOver, closeRefused } = useSetup(client);
  const keep = useAskKeep();
  const demo = useIsDemo();
  const title = useRef<HTMLHeadingElement>(null);
  const box = useRef<HTMLButtonElement>(null);
  /** The documents were there and are gone, by "Start over" here or in another tab. */
  const [emptied, setEmptied] = useState(false);
  useNothingOpens();

  const progress: Progress | null | undefined = sending ? PROGRESS[sending === "rest" && setup?.samples ? "samples" : sending] : filled !== undefined ? addingOf(filled, setup?.documents.length) : setup && progressOf(setup);
  const done = setup && !sending ? (gaveNothing(setup) ? NOTHING : readLine(setup)) : null;
  // The bar's words without its count, which would be heard at every document.
  const status = useAnnouncement(failure && (!setup || failure.signIn) ? `${NOT_LOADED}. ${failure.why}` : !setup ? LOADING : (progress?.label.split(",")[0] ?? done ?? (emptied ? "Your company is empty." : "")));
  const left = setup && !sending ? leftOver(setup, new Date()) : null;

  const notAdded = unsent ? unsent.title : refused.length ? `${refused.length === 1 ? "1 file wasn't" : `${refused.length} files weren't`} added` : undefined;
  const whyNot = refused.map(({ name, reason }) => `${name} ${REFUSED[reason]}`);
  const lost = failure && setup && isBusy(setup) && !failure.signIn;
  const refusal = useAnnouncement(notAdded ? [notAdded, unsent?.why, ...whyNot].filter(Boolean).join(". ") : "");
  const warning = useAnnouncement(lost ? `${failure.why} ${MAY_READ}` : (left?.lines.join(" ") ?? ""));

  // What the other pages show from before counts until the documents change, which may be while this page is closed.
  const reading = Boolean(setup && isBusy(setup));
  const held = setup && heldBy(setup);
  useEffect(() => {
    if (held !== undefined) keep.documentsAre(held, reading || Boolean(sending));
    // The next page needn't look for itself, unless something is on its way.
    keep.sawSetup((!sending && setup) || null);
  }, [held, reading, sending, setup, keep]);

  const hasDocuments = setup && setup.documents.length > 0;
  const hadDocuments = useRef(false);
  useLayoutEffect(() => {
    setEmptied(hadDocuments.current && hasDocuments === false);
    hadDocuments.current = Boolean(hasDocuments);
  }, [hasDocuments]);

  // What was pressed goes when files are sent, when the rest is read, when the company is emptied and when the sign-in ends, and the focus with it: to the page's title.
  const signIn = failure?.signIn;
  useLayoutEffect(() => {
    if ((sending || emptied || (signIn && hadDocuments.current)) && document.activeElement === document.body) title.current?.focus();
  }, [sending, emptied, signIn]);

  const intro = setup && sending !== "samples" && (sending === "files" ? "Keep this page open until they are sent." : introOf(setup));
  const room = setup && !sending && hasRoom(setup);
  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <h1 ref={title} tabIndex={-1} className={styles.title}>{SECTION.label}</h1>
        {!setup && !failure && <SkeletonText className={styles.held} />}
        {intro && !signIn && <p className={answer.asOf}>{intro}</p>}
      </header>
      <span role="status" className="cds--visually-hidden">{status}</span>
      <span role="status" className="cds--visually-hidden">{refusal}</span>
      <span role="status" className="cds--visually-hidden">{warning}</span>
      {failure && (!setup || signIn) ? (
        <ListFailed company={company.id} back={sectionHref(company.id, "documents")} title={NOT_LOADED} page="Adding documents" failure={failure} waiting={looking} onRetry={() => void look()} />
      ) : !setup ? (
        <div aria-hidden data-loading><SkeletonText paragraph lineCount={4} /></div>
      ) : (
        <>
          {done && (
            // Carbon's notification takes no link inside it, so it lies over its end.
            <div className={styles.done}>
              <InlineNotification className={answer.marker} kind={done === NOTHING ? "warning" : "success"} aria-live="off" lowContrast hideCloseButton title={done} />
              {done !== NOTHING && <CarbonLink as={Link} href={sectionHref(company.id, "ask")}>Ask a question</CarbonLink>}
            </div>
          )}
          {left && (
            <div className={styles.left}>
              <InlineNotification className={answer.marker} kind="warning" aria-live="off" lowContrast hideCloseButton>
                <ul className={styles.lines}>{left.lines.map((line) => <li key={line}>{line}</li>)}</ul>
              </InlineNotification>
              {left.action && <Button kind="tertiary" onClick={() => void read([])}>{left.action}</Button>}
            </div>
          )}
          {notAdded && (
            <InlineNotification
              className={answer.marker}
              kind="warning"
              aria-live="off"
              lowContrast
              title={notAdded}
              onCloseButtonClick={() => {
                closeRefused();
                (box.current ?? title.current)?.focus();
              }}
            >
              {unsent && <p className={styles.lines}>{unsent.why}</p>}
              {refused.length > 0 && <ul className={styles.lines}>{whyNot.map((why, i) => <li key={i}>{why}</li>)}</ul>}
            </InlineNotification>
          )}
          {lost && <InlineNotification className={answer.marker} kind="warning" aria-live="off" lowContrast hideCloseButton title={failure.why} subtitle={MAY_READ} />}
          {room && !demo && <Box buttonRef={box} first={!setup.documents.length} onFiles={(files, folders) => void read(files, folders)} />}
          {room && !hasDocuments && (
            <section className={styles.samples}>
              {!demo && <h2 className={styles.handy}>No documents handy?</h2>}
              <p>{demo ? "In the demo, Canon works with" : "Use"} six made-up documents from a climbing gym. Two of them disagree, and one can&apos;t be read.</p>
              <Button kind={demo ? "primary" : "tertiary"} renderIcon={Add} onClick={() => void addSamples()}>Add the sample documents</Button>
            </section>
          )}
          {!room && !reading && !sending && setup.documents.length >= MAX_DOCUMENTS && <p className={answer.asOf}>That is all {MAX_DOCUMENTS} documents. Start over to use others.</p>}
          {progress && <ProgressBar label={progress.label} value={progress.value} max={progress.max} />}
          {hasDocuments && (
            <>
              <ul className={styles.list} aria-label={documentsOf(setup.documents.length)}>
                {setup.documents.map((doc, i) => <DocumentRow key={i} doc={doc} />)}
              </ul>
              {sending !== "files" && <StartOver documents={setup.documents.length} onStartOver={async () => {
                const done = await startOver();
                // Here too, for someone who left the page while it was emptying.
                if (done) keep.documentsAre("");
                return done;
              }} />}
            </>
          )}
        </>
      )}
    </div>
  );
}

const FINGER = "(pointer: coarse)";
const subscribe = (changed: () => void) => {
  const finger = matchMedia(FINGER);
  finger.addEventListener("change", changed);
  return () => finger.removeEventListener("change", changed);
};

/** The names of the folders in a drop, which Carbon leaves out without a word. */
function foldersIn(e: { nativeEvent?: Event }): string[] {
  const items = e.nativeEvent instanceof DragEvent ? [...(e.nativeEvent.dataTransfer?.items ?? [])] : [];
  return items.flatMap((item) => {
    const entry = item.webkitGetAsEntry();
    return entry?.isDirectory ? [entry.name] : [];
  });
}

/** Where files are dropped, or chosen by pressing it. Nothing can be dropped with a finger. */
function Box({ buttonRef, first, onFiles }: { buttonRef: React.Ref<HTMLButtonElement>; first: boolean; onFiles: (files: File[], folders: string[]) => void }) {
  const finger = useSyncExternalStore(subscribe, () => matchMedia(FINGER).matches, () => false);
  const words = finger ? "Choose files" : first ? "Drop documents here, or choose files" : "Drop more documents here, or choose files";
  return (
    <div className={first ? styles.box : `${styles.box} ${styles.low}`}>
      <FileUploaderDropContainer innerRef={buttonRef} multiple labelText={words} onAddFiles={(e, { addedFiles }) => {
        const folders = foldersIn(e);
        if (addedFiles.length || folders.length) onFiles(addedFiles, folders);
      }} />
      <Upload className={styles.up} aria-hidden />
      <p className={styles.limits}>PDF, Word, web page or Markdown. Up to {MAX_DOCUMENTS} files, 5 MB each.</p>
    </div>
  );
}

function DocumentRow({ doc }: { doc: SetupDocument }) {
  const { mark, line, more } = rowOf(doc);
  const Mark = MARKS[mark];
  const Kind = /\.pdf$/i.test(doc.name) ? DocumentPdf : /\.docx$/i.test(doc.name) ? DocumentWordProcessor : Document;
  return (
    <li className={styles.row} data-mark={mark}>
      <Kind className={styles.kind} size={20} aria-hidden />
      <span className={styles.name}>{doc.name}</span>
      <Mark className={styles.mark} aria-hidden />
      <span className={styles.words}>
        <span>{line}</span>
        {more.map((words) => <span key={words} className={styles.more}>{words}</span>)}
      </span>
    </li>
  );
}

/** A file dropped beside the box would open in place of the page. */
function useNothingOpens() {
  useEffect(() => {
    const stop = (e: DragEvent) => e.preventDefault();
    addEventListener("dragover", stop);
    addEventListener("drop", stop);
    return () => {
      removeEventListener("dragover", stop);
      removeEventListener("drop", stop);
    };
  }, []);
}
