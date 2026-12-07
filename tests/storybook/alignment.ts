/**
 * Measures an icon and label pair by the rules in docs/specs/icon-label-alignment.md:
 * the icon's ink centroid against line one's cap band, and that band against its container.
 * Runs in the page, so every engine is measured by its own layout.
 */
import type { Locator, Page } from "@playwright/test";

/** Cap heights the icon's ink centroid sits below the cap band's centre: the one place the check holds the number. */
const ICON_OFFSET = 0.07;
export const TOLERANCE = 0.5;

export type Measure = {
  /** Distance from the icon's ink centroid to where the rule wants it, in px. Null for a pair with no icon. */
  iconError: number | null;
  /** Distance from line one's cap-band centre to the container's centre, in px. Null for a pair with no edge. */
  containerError: number | null;
  height: number;
  lines: number;
  /** The text on each line, top to bottom. */
  lineTexts: string[];
  /** Where, as an index into the text, a line breaks with no space or hyphen at the break. */
  midWordBreaks: number[];
  /** True when every line's text box is inside the container's border. */
  inkInside: boolean;
  /** The least horizontal gap, in px, from any line's ink to the pill's right outline at that height, corner curve included. Null for a pair with no edge. */
  cornerClearance: number | null;
  /**
   * The least that clearance may be, from the pill's own geometry: the flat gap Carbon's tag gives its
   * text at the start, its border plus its inline padding, with no curve inset. The clearance it is
   * compared with does take the curve, so the end side must give the curve's inset on top. Null for a
   * pair with no edge.
   */
  clearanceFloor: number | null;
  /** The pill's width, and the flat gap from its left outline to its first content and from its last character to its right outline, in px. */
  width: number;
  startGap: number | null;
  endGap: number | null;
  textBoxSupported: boolean;
};

/** Waits for the fonts, and fails when Plex's regular face did not load: a measure on the fallback font means nothing. */
export async function fontsReady(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  const plex = await page.evaluate(() => [...document.fonts].filter((f) => f.family.includes("IBM Plex Sans")).map((f) => `${f.weight} ${f.style} ${f.status}`));
  if (!plex.includes("400 normal loaded")) throw new Error(`IBM Plex Sans 400 is not loaded: ${JSON.stringify(plex)}`);
}

/**
 * `root` holds the pair. `parts.icon` is the svg inside it. `parts.label` is the element holding the text,
 * or absent when the text sits loose in `root`. `edge` says the root is a container with a visible edge.
 */
export function measure(root: Locator, parts: { icon?: string; label?: string; edge: boolean; centre?: boolean }): Promise<Measure> {
  return root.evaluate(async (box, { icon, label, edge, centre, iconOffset }) => {
    // A text node can't take a probe in a flex row, so loose text is wrapped for the measure and unwrapped after.
    let wrapper: HTMLElement | null = null;
    let textHost = label ? box.querySelector<HTMLElement>(label)! : box;
    if (!label) {
      const texts = [...box.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE);
      wrapper = document.createElement("span");
      box.insertBefore(wrapper, texts[0]!);
      for (const t of texts) wrapper.append(t);
      textHost = wrapper;
    }
    const probe = document.createElement("span");
    probe.style.cssText = "display:inline-block;width:0;height:0";
    textHost.prepend(probe);
    const baseline = probe.getBoundingClientRect().bottom;
    probe.remove();

    // The canvas font is built from the computed parts: the `font` shorthand can come back empty.
    const s = getComputedStyle(textHost);
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    const cap = ctx.measureText("H").actualBoundingBoxAscent;
    const capCentre = baseline - cap / 2;

    let iconError: number | null = null;
    if (icon) {
      const svg = box.querySelector(icon)!;
      const r = svg.getBoundingClientRect();
      const SCALE = 16;
      const clone = svg.cloneNode(true) as SVGElement;
      clone.setAttribute("width", String(r.width * SCALE));
      clone.setAttribute("height", String(r.height * SCALE));
      const image = new Image();
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = r.width * SCALE;
      canvas.height = r.height * SCALE;
      const c = canvas.getContext("2d")!;
      c.drawImage(image, 0, 0);
      const { data, width, height } = c.getImageData(0, 0, canvas.width, canvas.height);
      let weight = 0;
      let rows = 0;
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const a = data[(y * width + x) * 4 + 3]!; weight += a; rows += a * (y + 0.5); }
      // A spinner is read at its rotation centre, the middle of its box, so the frame it was caught in doesn't matter.
      const centroid = centre ? r.top + r.height / 2 : r.top + rows / weight / SCALE;
      iconError = centroid - (capCentre + iconOffset * cap);
    }

    // Per character, to see where lines break.
    const range = document.createRange();
    const walker = document.createTreeWalker(textHost, NodeFilter.SHOW_TEXT);
    const chars: { ch: string; top: number; bottom: number }[] = [];
    const charRects: DOMRect[] = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent!;
      for (let i = 0; i < text.length; i++) {
        range.setStart(n, i);
        range.setEnd(n, i + 1);
        const rect = range.getClientRects()[0];
        if (rect) {
          chars.push({ ch: text[i]!, top: rect.top, bottom: rect.bottom });
          charRects.push(rect);
        }
      }
    }
    const tops = [...new Set(chars.map((c) => Math.round(c.top)))];
    const lineTexts = tops.map((t) => chars.filter((c) => Math.round(c.top) === t).map((c) => c.ch).join(""));
    const midWordBreaks: number[] = [];
    chars.forEach((c, i) => {
      const prev = chars[i - 1];
      if (prev && Math.abs(prev.top - c.top) > 2 && !/[\s-]/.test(prev.ch + c.ch)) midWordBreaks.push(i);
    });

    const b = box.getBoundingClientRect();
    const boxStyle = getComputedStyle(box);
    const border = parseFloat(boxStyle.borderTopWidth) || 1;
    const inkInside = !edge || chars.every((c) => c.top >= b.top + border && c.bottom <= b.bottom - border);

    // The least horizontal gap, in px, from any character's ink to the pill's right outline at that
    // height, corner curve included. The ink of a character is its cap band: from the cap top to the baseline.
    let cornerClearance: number | null = null;
    let clearanceFloor: number | null = null;
    let startGap = 0;
    if (edge) {
      const radius = Math.min(parseFloat(boxStyle.borderTopRightRadius) || 0, b.height / 2, b.width / 2);
      const ascent = ctx.measureText("H").fontBoundingBoxAscent;
      // How far in from the box's side the outline sits at a height y: nothing on the straight, the arc in a corner.
      const inset = (y: number) => {
        const into = Math.max(b.top + radius - y, y - (b.bottom - radius), 0);
        return radius - Math.sqrt(Math.max(radius * radius - into * into, 0));
      };
      let least = Infinity;
      for (const rect of charRects) {
        for (const y of [rect.top + ascent - cap, rect.top + ascent]) {
          least = Math.min(least, b.right - inset(y) - rect.right);
        }
      }
      cornerClearance = least === Infinity ? null : least;
      // The floor: the gap Carbon's tag gives its text at the start, its border plus its inline padding
      // (the larger of the two sides: an icon tag spends 4px of the start on the icon's margin). The clearance
      // above already takes the corner curve's inset at the ink's own height, so the floor is that gap and the
      // end side must give the text the radius's inset on top of it.
      startGap = (parseFloat(boxStyle.borderLeftWidth) || 0) + Math.max(parseFloat(boxStyle.paddingLeft) || 0, parseFloat(boxStyle.paddingRight) || 0);
      clearanceFloor = startGap;
    }
    const out: Measure = {
      iconError,
      containerError: edge ? capCentre - (b.top + b.height / 2) : null,
      height: b.height,
      lines: tops.length,
      lineTexts,
      midWordBreaks,
      inkInside,
      cornerClearance,
      clearanceFloor,
      width: b.width,
      startGap: edge ? startGap : null,
      endGap: edge ? b.right - Math.max(...charRects.map((r) => r.right)) : null,
      textBoxSupported: CSS.supports("text-box", "trim-both cap alphabetic"),
    };
    if (wrapper) {
      wrapper.replaceWith(...wrapper.childNodes);
    }
    return out;
  }, { ...parts, iconOffset: ICON_OFFSET });
}
