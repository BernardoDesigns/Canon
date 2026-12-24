/**
 * A section's empty state: a Carbon pictogram, the section's name, what it is
 * for, why it is empty and the way on.
 */
import { Button, Link as CarbonLink } from "@carbon/react";
import type { Ref } from "react";
import { Link } from "./link.ts";
import type { Section } from "./sections.ts";
import styles from "./shell.module.scss";

/** The one way on. `quiet` is a link, for when nothing has to be done. */
export type Action = { label: string; href: string; quiet?: boolean };

/**
 * `note` replaces the line about Phase 3, for a section that is built and has nothing to show; "" leaves no line.
 * With `titleRef` the title can be given the focus, when the control that had it is gone.
 */
export function EmptyState({ section, tenantName, note, titleRef, action }: { section: Section; tenantName: string; note?: string; titleRef?: Ref<HTMLHeadingElement>; action?: Action }) {
  const Pictogram = section.pictogram;
  return (
    <section className={styles.empty} aria-labelledby={`empty-${section.id}`}>
      <Pictogram className={styles.pictogram} aria-hidden />
      <h1 ref={titleRef} tabIndex={titleRef ? -1 : undefined} id={`empty-${section.id}`} className={styles.emptyTitle}>
        {section.label}
      </h1>
      <p className={styles.emptyText}>{section.description}</p>
      {note !== "" && <p className={styles.emptyNote}>{note ?? `Nothing here yet for ${tenantName}. This section arrives in Phase 3.`}</p>}
      {action && (action.quiet ? <CarbonLink as={Link} href={action.href}>{action.label}</CarbonLink> : <Button as={Link} href={action.href}>{action.label}</Button>)}
    </section>
  );
}
