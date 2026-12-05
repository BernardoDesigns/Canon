# Failing-first run (criterion 7)

The check (`tests/storybook/icon-label-alignment.spec.ts`), run against `main`'s
components, before any fix. Command: `npx playwright test icon-label-alignment`,
on a Storybook built from `main`'s `components/` plus the new stories.

Chromium and WebKit fail on the Conflicting tag on both rules, at all four widths
in both themes. Firefox cannot launch in the build sandbox ("Failed to launch the
browser process"), so it has no numbers (see the SPEC's Open questions).

Misses, in px off the rule (tolerance 0.5):

| Pair | Chromium | WebKit |
| --- | --- | --- |
| Conflicting tag, icon ink centroid | 1.07 | 0.59 |
| Conflicting tag, cap band in the pill (one line) | -2.19 | -1.70 |
| Policy age indicator, icon ink centroid | 1.56 | 1.31 |
| Copy succeeded, icon ink centroid | -0.86 | -1.11 |
| Copy failed, icon ink centroid | -0.83 | -1.08 |
| Confidence tag, cap band in the pill | within 0.5 | within 0.5 |

Chromium's numbers match the SPEC's build notes (cap band 2.19px high in the
pill, icon centroid 1.66px below the cap-band centre against the rule's 0.58).

The ARIA snapshots in `tests/storybook/icon-label-alignment.spec.ts-snapshots/`
were taken on this same run, before the fix (criterion 11).
