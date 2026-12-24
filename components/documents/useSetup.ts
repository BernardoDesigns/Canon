"use client";
/**
 * Where a person's documents stand, kept up to date (docs/specs/documents-page.md). While this page sends documents it
 * listens to the reply. When it isn't the one that sent them, or the reply broke off, it asks every few seconds instead.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Result } from "../../lib/kb/client.ts";
import { failureOf, type Failure } from "../ask/outcome.ts";
import type { DocumentsClient } from "./client.ts";
import { fillingIn, isBusy, MAX_DROP_MB, TOO_MUCH, type Refused, type Setup } from "./documents.ts";

/** The API takes 20 requests a minute from one address, so this leaves room for one tab and a few questions. With two tabs one is told to wait for a moment, and does. */
export const ASK_EVERY_MS = 5000;

/** How long each sample document waits for its result to show. */
const FILL_EVERY_MS = 500;

const STILL_READING = "Canon is still reading. Add these when it is done.";

const SAMPLES_NOT_ADDED = "The sample documents weren't added";

const isSetup = (data: unknown): data is Setup => typeof (data as Setup | null)?.state === "string" && Array.isArray((data as Setup).documents);

export function useSetup(client: DocumentsClient) {
  const [setup, setSetup] = useState<Setup>();
  /** Why the last look failed. The setup from before stays. */
  const [failure, setFailure] = useState<Failure>();
  const [looking, setLooking] = useState(true);
  /** What is on its way and not taken yet: files, the ask to read the rest, or the ask for the samples. */
  const [sending, setSending] = useState<"files" | "rest" | "samples">();
  /** How many of the samples show their result, while they come in one by one. They are all there already. */
  const [filled, setFilled] = useState<number>();
  const [refused, setRefused] = useState<Refused[]>([]);
  /** Why nothing of the last drop was taken, or the rest isn't being read. */
  const [unsent, setUnsent] = useState<{ title: string; why: string }>();
  /** Goes up when what is on its way no longer counts: a newer look, a new drop, an emptied company, or a page that is gone. */
  const turn = useRef(0);
  const [listening, setListening] = useState(false);

  const take = useCallback((reply: Result<Setup> | null) => {
    if (reply?.ok && isSetup(reply.data)) {
      setSetup(reply.data);
      setFailure(undefined);
    } else setFailure(failureOf(reply, Date.now()));
  }, []);

  const look = useCallback(async () => {
    const mine = ++turn.current;
    setLooking(true);
    const reply = await client.look().catch(() => null);
    if (mine !== turn.current) return;
    setLooking(false);
    take(reply);
  }, [client, take]);

  useEffect(() => {
    void look();
    return () => void turn.current++;
  }, [look]);

  const waits = !listening && !looking && setup !== undefined && (isBusy(setup) || failure?.canAskAgain === true);
  useEffect(() => {
    if (!waits) return;
    // Adding the samples takes the server about a second.
    const timer = setTimeout(() => void look(), Math.max(setup?.samples && !failure ? 1000 : ASK_EVERY_MS, (failure?.waitSeconds ?? 0) * 1000));
    return () => clearTimeout(timer);
  }, [waits, setup, failure, look]);

  /** Sends files, or with none has the rest read. Folders are never sent, only named. */
  const read = useCallback(async (files: File[], folders: string[] = []) => {
    const left = folders.map((name): Refused => ({ name, reason: "folder" }));
    setRefused(left);
    setUnsent(undefined);
    if (left.length && !files.length) return;
    const title = files.length ? "Your documents weren't added" : "Canon didn't start reading";
    // Checked here too: a browser that is cut off in the middle of sending only says that the connection was lost.
    if (files.reduce((sum, file) => sum + file.size, 0) > MAX_DROP_MB * 1024 * 1024) return setUnsent({ title, why: TOO_MUCH });
    const mine = ++turn.current;
    const current = () => mine === turn.current;
    let arrived = false;
    setSending(files.length ? "files" : "rest");
    setListening(true);
    const reply = await client.read(files, {
      refused: (names) => current() && setRefused([...left, ...names]),
      setup: (now) => {
        if (!current()) return;
        arrived = true;
        setSending(undefined);
        setSetup(now);
        setFailure(undefined);
      },
    }).catch(() => null);
    if (!current()) return;
    setSending(undefined);
    setListening(false);
    const isBusyElsewhere = reply && !reply.ok && reply.state === "busy";
    // Someone who only wanted the rest read has it being read.
    if (!arrived && (files.length || !isBusyElsewhere)) setUnsent({ title, why: isBusyElsewhere ? STILL_READING : failureOf(reply, Date.now()).why });
    // The reply ended, broke off or was a refusal. Either way the server knows where things stand.
    void look();
  }, [client, look]);

  const addSamples = useCallback(async () => {
    setRefused([]);
    setUnsent(undefined);
    const mine = ++turn.current;
    const current = () => mine === turn.current;
    setLooking(false);
    setListening(true);
    setSending("samples");
    const reply = await client.addSamples().catch(() => null);
    if (!current()) return;
    const added = reply?.ok && isSetup(reply.data);
    // A lost reply doesn't say whether they were added. The server knows.
    const now = added ? reply : await client.look().catch(() => null);
    if (!current()) return;
    setSending(undefined);
    setListening(false);
    if (!added) setUnsent({ title: SAMPLES_NOT_ADDED, why: reply && !reply.ok && reply.state === "busy" ? STILL_READING : failureOf(reply, Date.now()).why });
    if (now?.ok && isSetup(now.data) && now.data.samples && !isBusy(now.data) && !matchMedia("(prefers-reduced-motion: reduce)").matches) setFilled(0);
    take(now);
  }, [client, take]);

  const most = setup?.documents.length ?? 0;
  useEffect(() => {
    if (filled === undefined) return;
    const timer = setTimeout(() => setFilled(filled + 1 < most ? filled + 1 : undefined), FILL_EVERY_MS);
    return () => clearTimeout(timer);
  }, [filled, most]);

  /** Empties the company. False when it didn't work. */
  const startOver = useCallback(async () => {
    const reply = await client.startOver().catch(() => null);
    if (!reply?.ok) return false;
    // What was on its way is about the company from before.
    turn.current++;
    setListening(false);
    setLooking(false);
    setSending(undefined);
    setFilled(undefined);
    setRefused([]);
    setUnsent(undefined);
    take(reply);
    return true;
  }, [client, take]);

  return { setup: setup && filled !== undefined ? fillingIn(setup, filled) : setup, filled, failure, looking, sending, refused, unsent: setup?.samples && unsent?.title === SAMPLES_NOT_ADDED ? undefined : unsent, look, read, addSamples, startOver, closeRefused: () => (setRefused([]), setUnsent(undefined)) };
}
