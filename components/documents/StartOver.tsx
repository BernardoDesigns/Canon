"use client";
/** "Start over" and its dialog (docs/specs/documents-page.md). It goes with the documents, once they are gone. */
import { Button, ComposedModal, InlineLoading, InlineNotification, ModalBody, ModalFooter, ModalHeader } from "@carbon/react";
import { useRef, useState } from "react";
import answer from "../answer/answer.module.scss";
import { documentsOf } from "./documents.ts";
import styles from "./documents.module.scss";

export function StartOver({ documents, onStartOver }: { documents: number; /** False when it didn't work. */ onStartOver: () => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  const [emptying, setEmptying] = useState(false);
  const [failed, setFailed] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  // Beside the state, because Carbon's dialog keeps the `onClose` it was opened with for Escape.
  const busy = useRef(false);

  const close = () => {
    if (busy.current) return false;
    setOpen(false);
    // Not Carbon's `launcherButtonRef`, which also takes the focus when the page first shows the button.
    setTimeout(() => launcher.current?.focus());
  };
  const go = async () => {
    if (busy.current) return;
    busy.current = true;
    setEmptying(true);
    setFailed(false);
    const done = await onStartOver();
    busy.current = false;
    setEmptying(false);
    if (done) setOpen(false);
    else setFailed(true);
  };
  return (
    <div>
      <Button ref={launcher} kind="danger--ghost" className={styles.over} onClick={() => { setFailed(false); setOpen(true); }}>Start over</Button>
      <ComposedModal open={open} onClose={close} danger size="xs" aria-label="Start over?">
        <ModalHeader title="Start over?" iconDescription="Close" />
        <ModalBody>
          <p>This removes {documents === 1 ? "the document" : `all ${documentsOf(documents)}`} and everything Canon got from {documents === 1 ? "it" : "them"}. It can&apos;t be undone.</p>
          {failed && <InlineNotification className={`${answer.marker} ${styles.failed}`} kind="error" role="alert" lowContrast hideCloseButton title="It didn't work." subtitle="Try again." />}
        </ModalBody>
        <ModalFooter>
          <Button kind="secondary" aria-disabled={emptying} onClick={close}>Cancel</Button>
          {/* Not the disabled attribute while it empties: that would drop the keyboard's place. */}
          <Button kind="danger" aria-disabled={emptying} onClick={() => void go()}>
            {emptying ? <InlineLoading className={styles.starting} description="Starting over" /> : "Start over"}
          </Button>
        </ModalFooter>
      </ComposedModal>
    </div>
  );
}
