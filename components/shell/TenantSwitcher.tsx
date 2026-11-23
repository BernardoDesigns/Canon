"use client";
/**
 * The tenant dropdown in the header, next to the product name (plan section 4).
 *
 * The tenant lives in the URL only. Choosing another company navigates to the
 * same section under that company's URL, so nothing typed or loaded carries
 * across. At phone width the "Company" label hides and only the name shows.
 */
import { Dropdown } from "@carbon/react";
import { usePathname, useRouter } from "next/navigation.js";
import { DEFAULT_SECTION, sectionFromPath, sectionHref } from "./sections.ts";
import styles from "./shell.module.scss";

export interface TenantOption {
  id: string;
  name: string;
}

export function TenantSwitcher({ tenants, current }: { tenants: TenantOption[]; current: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const selected = tenants.find((t) => t.id === current);
  return (
    <div className={styles.tenant}>
      <Dropdown<TenantOption>
        id="canon-tenant-switcher"
        type="inline"
        size="md"
        titleText={<span className={styles.tenantLabel}>Company</span>}
        label="Choose a company"
        items={tenants}
        itemToString={(t) => t?.name ?? ""}
        selectedItem={selected}
        onChange={({ selectedItem }) => {
          if (!selectedItem || selectedItem.id === current) return;
          router.push(sectionHref(selectedItem.id, sectionFromPath(pathname, current) ?? DEFAULT_SECTION));
        }}
      />
    </div>
  );
}
