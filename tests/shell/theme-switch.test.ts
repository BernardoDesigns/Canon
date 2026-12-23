/**
 * The server's HTML for the header's theme switch. With no browser there, Carbon's Menu prints its closed menu in place,
 * and the browser prints nothing. React then throws the whole page away and draws it again.
 */
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import { ThemeSwitch } from "../../components/shell/ThemeSwitch.tsx";

test("the server prints the theme button and no menu, as the browser does", () => {
  const html = renderToString(createElement(ThemeSwitch));
  expect(html).toContain('aria-label="Theme: Use system setting"');
  expect(html).not.toContain('role="menu"');
});
