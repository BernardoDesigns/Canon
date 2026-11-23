import type { ReactNode } from "react";
import { themeInitScript } from "../theme/apply-theme.ts";
import { themes } from "../theme/canon-theme.ts";
import "./fonts.css";
import "./globals.scss";
import "../theme/canon-tokens.css";

export const metadata = { title: "Canon", description: "A versioned, cited knowledge base." };

/**
 * The server renders the light theme; the head script switches to the stored
 * choice or the system setting before first paint, so React may see different
 * theme marks on <html> than it rendered. suppressHydrationWarning covers
 * exactly that one element.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`cds--${themes.light}`} data-carbon-theme={themes.light} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
