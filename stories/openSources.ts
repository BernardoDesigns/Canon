import { userEvent, within } from "storybook/test";

/** The line on an answer that opens its sources, by any of the things it can say. */
export const SOURCES_LINE = /^(\d+ (sources?|quotes from)|Settled by a person)\b/;

/** Opens an answer's sources, as a person does before reading a quote, and waits until the card is still. */
export async function openSources(canvasElement: HTMLElement) {
  const line = await within(canvasElement).findByRole("button", { name: SOURCES_LINE }, { timeout: 3000 });
  await userEvent.click(line);
  await Promise.all(line.parentElement!.getAnimations({ subtree: true }).map((motion) => motion.finished));
}
