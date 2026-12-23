"use client";
/**
 * One line that opens what is behind it, in place and slowly: an answer's sources (docs/specs/fold-away-sources.md) and a
 * question's evidence (docs/specs/s8-eval-question.md). The styles hold the time and the curve.
 */
import { ChevronDown } from "@carbon/icons-react";
import { type ReactNode, useId, useLayoutEffect, useRef, useState } from "react";
import styles from "./fold.module.scss";

export function Fold({ line, icon, startsOpen = false, onClose, children }: {
  line: string;
  icon?: ReactNode;
  startsOpen?: boolean;
  /** Runs when a person closes it. Return true to put the focus back on the line. */
  onClose?: () => boolean;
  children: ReactNode;
}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const fold = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(startsOpen);
  // Still on the page while it closes.
  const [shown, setShown] = useState(open);
  const from = useRef<number | null>(null);

  const press = () => {
    from.current = fold.current!.offsetHeight;
    setOpen(!open);
    setShown(true);
    if (open && onClose?.()) button.current!.focus({ preventScroll: true });
  };

  useLayoutEffect(() => {
    const el = fold.current!;
    if (from.current === null) return;
    // The styles hold the time and the curve, and take both away with reduced motion.
    const { transitionDuration, transitionTimingFunction: easing } = getComputedStyle(el);
    const duration = parseFloat(transitionDuration) * 1000;
    const height = (px: number) => ({ blockSize: `${px}px` });
    const grow = el.animate([height(from.current), height(open ? el.scrollHeight : 0)], { duration, easing });
    from.current = null;
    const away = { opacity: 0, transform: "translateY(var(--canon-space-control-gap))" };
    const here = { opacity: 1, transform: "none" };
    // Opening, the quotes come one after the other, a quarter of the time apart. Closing, they go together.
    const quotes = [...el.querySelectorAll("ol > li")].map((quote, i) =>
      quote.animate(open ? [away, here] : [here, away], { duration, easing, delay: open ? (i * duration) / 4 : 0, fill: "both" }),
    );
    grow.onfinish = () => open || setShown(false);
    return () => [grow, ...quotes].forEach((motion) => motion.cancel());
  }, [open]);

  return (
    <>
      <button ref={button} type="button" className={styles.line} aria-expanded={open} aria-controls={id} onClick={press}>
        {icon}
        <span>{line}</span>
        <ChevronDown aria-hidden className={styles.turn} />
      </button>
      <div ref={fold} id={id} className={styles.fold} hidden={!shown}>
        {children}
      </div>
    </>
  );
}
