/**
 * A section's empty state until Phase 3 fills it: a Carbon pictogram, the
 * section's name and what it will do.
 */
import type { Ref } from "react";
import type { Section } from "./sections.ts";
import styles from "./shell.module.scss";

/**
 * `note` replaces the line about Phase 3, for a section that is built and has nothing to show; "" leaves no line.
 * With `titleRef` the title can be given the focus, when the control that had it is gone.
 */
export function EmptyState({ section, tenantName, note, titleRef }: { section: Section; tenantName: string; note?: string; titleRef?: Ref<HTMLHeadingElement> }) {
  const Pictogram = section.pictogram;
  return (
    <section className={styles.empty} aria-labelledby={`empty-${section.id}`}>
      <Pictogram className={styles.pictogram} aria-hidden />
      <h1 ref={titleRef} tabIndex={titleRef ? -1 : undefined} id={`empty-${section.id}`} className={styles.emptyTitle}>
        {section.label}
      </h1>
      <p className={styles.emptyText}>{section.description}</p>
      {note !== "" && <p className={styles.emptyNote}>{note ?? `Nothing here yet for ${tenantName}. This section arrives in Phase 3.`}</p>}
    </section>
  );
}
