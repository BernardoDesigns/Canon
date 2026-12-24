"use client";
/**
 * Stands before a page that is about a company's documents (docs/specs/empty-pages.md). In a person's own company it shows
 * the page once there is something to answer from, and until then why there isn't, with the one way on. The example
 * companies always have documents, so their pages show at once.
 */
import { SkeletonText } from "@carbon/react";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { failureOf, type Outcome } from "../ask/outcome.ts";
import { useAnnouncement } from "../ask/RetryButton.tsx";
import { useAskKeep } from "../providers/AskKeepProvider.tsx";
import { useIsDemo } from "../providers/DemoProvider.tsx";
import { EmptyState } from "../shell/EmptyState.tsx";
import { OWN_COMPANY, sectionHref, SECTIONS } from "../shell/sections.ts";
import shell from "../shell/shell.module.scss";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { documentsClient, type DocumentsClient } from "./client.ts";
import { demoDocumentsClient } from "./demo.ts";
import { emptyFor, type Filled } from "./empty.ts";
import { heldBy, isBusy, isSetup, type Setup } from "./documents.ts";
import { ASK_EVERY_MS } from "./useSetup.ts";

const LOADING = "Loading your documents";
const READY = "Your documents are ready.";
/** How many looks in a row may fail before the page no longer says that Canon is reading. */
const MOST_FAILS = 3;
/** From then on it looks this often, in case it was only the connection. */
const LOST_EVERY_MS = 30_000;
/** What another page saw this lately is believed. The API takes 20 requests a minute. */
const FRESH_MS = 20_000;
/** A look that takes longer has failed. */
const LOOK_MS = 10_000;

const Documents = createContext<{ setup: Setup | null; checking: boolean }>({ setup: null, checking: false });
/**
 * What a person's own documents gave, as last seen: null in the example companies, and when it can't be found out.
 * `checking` while a question came back because there was nothing to answer from, until the page knows where that leaves it.
 */
export const useDocuments = () => useContext(Documents);

type Props = { company: TenantOption; section: Filled; client?: Pick<DocumentsClient, "look">; children: ReactNode };

export function NeedsDocuments({ company, children, ...rest }: Props) {
  return company.id === OWN_COMPANY ? <Own company={company} {...rest}>{children}</Own> : children;
}

function Own({ company, section: id, client: given, children }: Props) {
  const section = SECTIONS.find((s) => s.id === id)!;
  const demo = useIsDemo();
  const [client] = useState(() => given ?? (demo ? demoDocumentsClient() : documentsClient()));
  const keep = useAskKeep();
  // Seen on another page: this one shows at once.
  const [setup, setSetup] = useState<Setup | null>(keep.setup?.answers ? keep.setup : null);
  /** Why the page can't say how far Canon is. */
  const [unknown, setUnknown] = useState<"signed out" | "lost" | null>(null);
  /** Goes up with each look, so that only the newest one counts. */
  const turn = useRef(0);
  const fails = useRef(0);
  /** Whether a look has worked, or another page's has. */
  const known = useRef(setup !== null);
  /** When to look again while Canon reads. A new one after each look. */
  const [again, setAgain] = useState({ inMs: ASK_EVERY_MS });
  const title = useRef<HTMLHeadingElement>(null);
  /** Whether the focus was in the page when it changed, and may go with what is no longer there. */
  const hadFocus = useRef(false);

  const look = useCallback(async () => {
    const mine = ++turn.current;
    const slow = new Promise<null>((resolve) => setTimeout(resolve, LOOK_MS, null));
    const reply = await Promise.race([client.look().catch(() => null), slow]);
    if (mine !== turn.current) return;
    hadFocus.current = Boolean(document.activeElement?.closest("main *"));
    if (!reply?.ok || !isSetup(reply.data)) {
      const { signIn, waitSeconds } = failureOf(reply, Date.now());
      if (!waitSeconds) fails.current++;
      // The page itself says what is wrong, and asks for the sign-in.
      const isLost = !known.current || fails.current >= MOST_FAILS;
      if (signIn || isLost) setUnknown(signIn ? "signed out" : "lost");
      return setAgain({ inMs: Math.max(isLost ? LOST_EVERY_MS : ASK_EVERY_MS, waitSeconds * 1000) });
    }
    fails.current = 0;
    known.current = true;
    const now = reply.data;
    const { draft } = keep;
    const failure = id === "ask" && keep.asked?.outcome?.failure;
    const isReading = keep.toQuestion || keep.asked?.waiting || (failure && !failure.notYet);
    keep.documentsAre(heldBy(now), isBusy(now), now.answers && isReading ? "reading" : "elsewhere");
    keep.sawSetup(now);
    // Nothing to answer from any more: what was asked goes, and its question waits for the box to be back.
    if (!now.answers) {
      if (keep.asked) keep.setAsked(null);
      keep.draft = draft && { ...draft, sent: null };
    }
    setUnknown(null);
    setSetup(now);
    setAgain({ inMs: ASK_EVERY_MS });
  }, [client, id, keep]);
  useEffect(() => {
    const { setup: seen, setupAt, asked } = keep;
    if (!seen?.answers || isBusy(seen) || Date.now() - setupAt > FRESH_MS || asked?.outcome?.failure?.notYet) void look();
    return () => {
      turn.current++;
      // An answer from before the documents changed stayed while it was read. It goes with the page.
      if (keep.setup && !keep.asked?.waiting) keep.documentsAre(heldBy(keep.setup), isBusy(keep.setup), "elsewhere");
    };
  }, [look, keep]);

  // Also while Canon can answer from earlier documents, so that a question asked after the reading is known to be about the new ones.
  const waits = unknown !== "signed out" && (setup ? isBusy(setup) : unknown === "lost");
  useEffect(() => {
    if (!waits) return;
    const timer = setTimeout(() => void look(), again.inMs);
    return () => clearTimeout(timer);
  }, [waits, again, look]);

  // Looks again when a question came back because the documents were gone by then, in another tab, and when none settles
  // it, because one that couldn't be read may have come in since.
  const outcome = useSyncExternalStore(keep.subscribe, () => keep.asked?.outcome ?? null, () => null);
  const refused = Boolean(outcome?.failure?.notYet);
  const asksAgain = refused || Boolean(outcome?.answer?.escalate);
  const [checked, setChecked] = useState<Outcome | null>(outcome);
  useEffect(() => {
    if (asksAgain && outcome !== checked) void look().then(() => setChecked(outcome));
  }, [asksAgain, outcome, checked, look]);

  const empty = setup && !unknown ? emptyFor(id, setup) : null;
  const shows = empty ? empty.note : setup || unknown ? "page" : "loading";
  const before = useRef(shows);
  const [said, say] = useState(shows === "loading" ? LOADING : "");
  const status = useAnnouncement(said);
  useLayoutEffect(() => {
    const was = before.current;
    before.current = shows;
    if (was === shows) return;
    say(empty ? empty.note : was === "loading" || unknown ? "" : READY);
    if (was === "loading" || !hadFocus.current || document.activeElement !== document.body) return;
    if (empty) title.current?.focus();
    else document.querySelector<HTMLElement>(id === "ask" ? "main textarea" : "main h1")?.focus();
  }, [shows, empty, unknown, id]);

  const checking = refused && outcome !== checked;
  const seen = useMemo(() => ({ setup, checking }), [setup, checking]);
  return (
    <Documents.Provider value={seen}>
      <span role="status" className="cds--visually-hidden">{status}</span>
      {empty ? (
        <EmptyState section={section} tenantName={company.name} note={empty.note} titleRef={title} action={{ ...empty.action, href: sectionHref(company.id, "documents") }} />
      ) : shows === "page" ? (
        children
      ) : (
        <div className={shell.loading}>
          <h1 className={shell.emptyTitle}>{section.label}</h1>
          <div aria-hidden data-loading><SkeletonText paragraph lineCount={4} /></div>
        </div>
      )}
    </Documents.Provider>
  );
}
