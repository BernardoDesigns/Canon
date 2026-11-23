/**
 * Storybook preview (docs/plans/phase-2.md, sections 2, 3 and 5).
 *
 * Two decorators, nothing else:
 * - the Carbon theme decorator: turns the `theme` global (light or dark) into
 *   both marks on <html>, through the same applyTheme the app uses.
 * - the fixture data provider: every story gets a fixture client, never the
 *   real one, so stories have no path to the network.
 *
 * Stories set `parameters.kb` to pick a tenant and scenario. They never set
 * their own `theme` global or `harness.theme` (tests/storybook enforces it).
 */
import { DecoratorHelpers } from "@storybook/addon-themes";
import type { Decorator, Preview } from "@storybook/nextjs-vite";
import { KbClientProvider } from "../components/providers/KbClientProvider.tsx";
import { fixtureClient, type Scenario } from "../lib/kb/fixtures/index.ts";
import { applyTheme } from "../theme/apply-theme.ts";
import { themes, type Mode } from "../theme/canon-theme.ts";
import "../app/fonts.css";
import "../app/globals.scss";
import "../theme/canon-tokens.css";

const { initializeThemeState, pluckThemeFromContext } = DecoratorHelpers;
const MODES = Object.keys(themes) as Mode[];
const DEFAULT_MODE: Mode = "light";

initializeThemeState(MODES, DEFAULT_MODE);

const withCarbonTheme: Decorator = (Story, context) => {
  const selected = pluckThemeFromContext(context);
  const mode: Mode = MODES.includes(selected as Mode) ? (selected as Mode) : DEFAULT_MODE;
  applyTheme(document.documentElement, mode);
  return <Story />;
};

export type KbParameters = { tenant?: string; scenario?: Scenario };

const withFixtureClient: Decorator = (Story, context) => {
  const kb = (context.parameters.kb ?? {}) as KbParameters;
  const client = fixtureClient(kb.tenant ?? "halden-goods", kb.scenario ?? "ok");
  return (
    <KbClientProvider client={client}>
      <Story />
    </KbClientProvider>
  );
};

const preview: Preview = {
  decorators: [withCarbonTheme, withFixtureClient],
  parameters: {
    layout: "padded",
    // What Atelier's render harness checks before each shot (plan section 2).
    harness: { theme: { attribute: "data-carbon-theme", values: { light: themes.light, dark: themes.dark } } },
  },
};

export default preview;
