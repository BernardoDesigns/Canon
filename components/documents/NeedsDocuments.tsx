"use client";
/**
 * Stands before a page that is about a company's documents (docs/specs/empty-pages.md). In a person's own company it shows
 * the page once there is something to answer from, and until then why there isn't, with the one way on. The example
 * companies always have documents, so their pages show at once.
 */
import { SkeletonText } from "@carbon/react";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useAnnouncement } from "../ask/RetryButton.tsx";
import { useAskKeep } from "../providers/AskKeepProvider.tsx";
import { EmptyState } from "../shell/EmptyState.tsx";
import { OWN_COMPANY, sectionHref, SECTIONS } from "../shell/sections.ts";
import shell from "../shell/shell.module.scss";
import type { TenantOption } from "../shell/TenantSwitcher.tsx";
import { documentsClient, type DocumentsClient } from "./client.ts";
import { emptyFor, type Filled } from "./empty.ts";
import { heldBy, isBusy, isSetup, type Setup } from "./documents.ts";
import { ASK_EVERY_MS } from "./useSetup.ts";

const READY = "Your documents are ready.";

const Documents = createContext<Setup | null>(null);
/** What a person's own documents gave, as last seen. Null in the example companies, and when it can't be found out. */
export const useDocuments = () => useContext(Documents);

type Props = { company: TenantOption; section: Filled; client?: Pick<DocumentsClient, "look">; children: ReactNode };

export function NeedsDocuments({ company, children, ...rest }: Props) {
  return company.id === OWN_COMPANY ? <Own company={company} {...rest}>{children}</Own> : children;
}

function Own({ company, section: id, client: given, children }: Props) {
  const section = SECTIONS.find((s) => s.id === id)!;
  const [client] = useState(() => given ?? documentsClient());
  const keep = useAskKeep();
  // Seen on another page: this one shows at once, and is checked meanwhile.
  const [setup, setSetup] = useState<Setup | null>(keep.setup?.answers ? keep.setup : null);
  const [unknown, setUnknown] = useState(false);
  /** Goes up with each look, so that only the newest one counts. */
  const turn = useRef(0);
  const [looks, setLooks] = useState(0);
  const title = useRef<HTMLHeadingElement>(null);
  /** Whether the focus was in the page when it changed, and may go with what is no longer there. */
  const hadFocus = useRef(false);

  const look = useCallback(async () => {
    const mine = ++turn.current;
    const reply = await client.look().catch(() => null);
    if (mine !== turn.current) return;
    hadFocus.current = Boolean(document.activeElement?.closest("main *"));
    setLooks((n) => n + 1);
    if (!reply?.ok || !isSetup(reply.data)) return setUnknown(true);
    const { draft } = keep;
    keep.documentsAre(heldBy(reply.data), isBusy(reply.data));
    keep.setup = reply.data;
    // Nothing to answer from any more: what was asked goes, and its question waits for the box to be back.
    if (!reply.data.answers) {
      if (keep.asked) keep.setAsked(null);
      keep.draft = draft && { ...draft, sent: null };
    }
    setUnknown(false);
    setSetup(reply.data);
  }, [client, keep]);
  useEffect(() => {
    void look();
    return () => void turn.current++;
  }, [look]);

  const waits = setup !== null && !setup.answers && isBusy(setup);
  useEffect(() => {
    if (!waits) return;
    const timer = setTimeout(() => void look(), ASK_EVERY_MS);
    return () => clearTimeout(timer);
  }, [waits, looks, look]);

  // A question was sent and the documents were gone by then, in another tab.
  const refused = useSyncExternalStore(keep.subscribe, () => Boolean(keep.asked?.outcome?.failure?.notYet), () => false);
  useEffect(() => {
    if (refused) void look();
  }, [refused, look]);

  const empty = setup ? emptyFor(id, setup) : null;
  const shows = empty ? "empty" : setup || unknown ? "page" : "loading";
  const before = useRef(shows);
  const [said, say] = useState("");
  const status = useAnnouncement(said);
  useLayoutEffect(() => {
    const was = before.current;
    before.current = shows;
    if (was === shows || was === "loading") return;
    say(empty ? empty.note : READY);
    if (!hadFocus.current || document.activeElement !== document.body) return;
    if (empty) title.current?.focus();
    else document.querySelector<HTMLElement>("main textarea")?.focus();
  }, [shows, empty]);

  return (
    <Documents.Provider value={setup}>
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
