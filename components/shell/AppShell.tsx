"use client";
/**
 * Carbon's UI shell for one tenant (docs/plans/phase-2.md, section 4).
 *
 * Header: menu button (below lg), product name, the tenant dropdown, a skip
 * link and the theme switch. Left panel: Wiki, Ask, Review, Evals. No right
 * panel in Phase 2.
 *
 * Takes no data client: the app wraps it in the real KbClientProvider and
 * Storybook in the fixture one, so the shell itself never reaches the API.
 */
import {
  Content,
  Header,
  HeaderContainer,
  HeaderGlobalBar,
  HeaderMenuButton,
  HeaderName,
  SideNav,
  SideNavItems,
  SideNavLink,
  SkipToContent,
} from "@carbon/react";
import { usePathname } from "next/navigation.js";
import type { ReactNode } from "react";
import { flushSync } from "react-dom";
import { Link } from "./link.ts";
import { sectionFromPath, sectionHref, SECTIONS } from "./sections.ts";
import styles from "./shell.module.scss";
import { TenantSwitcher, type TenantOption } from "./TenantSwitcher.tsx";
import { ThemeSwitch } from "./ThemeSwitch.tsx";

export const MAIN_ID = "main-content";

type ShellProps = { tenants: TenantOption[]; tenant: string; children: ReactNode };

export function AppShell(props: ShellProps) {
  // HeaderContainer draws `render` as a component, so it must be the same one on every render: a new function each time
  // would put the whole page up again and lose the focus. Its other props reach Frame as they are.
  return <HeaderContainer render={Frame} {...props} />;
}

function Frame({ tenants, tenant, children, isSideNavExpanded, onClickSideNavExpand }: ShellProps & { isSideNavExpanded: boolean; onClickSideNavExpand: () => void }) {
  const pathname = usePathname();
  const active = sectionFromPath(pathname, tenant);
  /** Below lg the menu lies over the page. Picking a section closes it, and the focus goes to the page. */
  const picked = () => {
    if (!isSideNavExpanded) return;
    // Closed first: the menu also toggles when the focus leaves it while it is open, which would open it again.
    flushSync(onClickSideNavExpand);
    document.getElementById(MAIN_ID)?.focus({ preventScroll: true });
  };
  return (
    <>
      <Header aria-label="Canon">
        <SkipToContent href={`#${MAIN_ID}`} />
        <HeaderMenuButton
          aria-label={isSideNavExpanded ? "Close menu" : "Open menu"}
          onClick={onClickSideNavExpand}
          isActive={isSideNavExpanded}
          aria-expanded={isSideNavExpanded}
        />
        <HeaderName href={sectionHref(tenant, "wiki")} prefix="" element={Link} className={styles.productName}>
          Canon
        </HeaderName>
        <TenantSwitcher tenants={tenants} current={tenant} />
        <HeaderGlobalBar>
          <ThemeSwitch />
        </HeaderGlobalBar>
        <SideNav aria-label="Sections" expanded={isSideNavExpanded} onSideNavBlur={onClickSideNavExpand} isPersistent className={styles.nav}>
          <SideNavItems>
            {SECTIONS.map((s) => (
              <SideNavLink
                key={s.id}
                as={Link}
                href={sectionHref(tenant, s.id)}
                renderIcon={s.icon}
                isActive={active === s.id}
                aria-current={active === s.id ? "page" : undefined}
                onClick={picked}
              >
                {s.label}
              </SideNavLink>
            ))}
          </SideNavItems>
        </SideNav>
      </Header>
      <Content id={MAIN_ID} tabIndex={-1} className={styles.content}>
        {children}
      </Content>
    </>
  );
}
