import { readFile } from "node:fs/promises";
import path from "node:path";
import { parse as parseHtml } from "node-html-parser";

export type Format = "md" | "html" | "pdf" | "docx";

export function formatOf(file: string): Format | null {
  const ext = path.extname(file).toLowerCase();
  if (ext === ".md" || ext === ".markdown") return "md";
  if (ext === ".html" || ext === ".htm") return "html";
  if (ext === ".pdf") return "pdf";
  if (ext === ".docx") return "docx";
  return null;
}

/**
 * The comparison form used everywhere a quote is checked against a source:
 * Unicode NFKC, curly quotes straightened, whitespace collapsed.
 */
export function normalize(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * A model sometimes ends its escalation reason with an extra closing brace, inside
 * the JSON string, so strict parsing keeps it. Drops those braces and logs each time
 * (`where` says which answer; the reason itself isn't logged). Text whose braces
 * balance is unchanged. Never use this on a quote.
 */
export function trimStrayBraces(reason: string, where: string, log: (line: string) => void = console.warn): string {
  const count = (s: string, brace: string) => s.split(brace).length - 1;
  let out = reason;
  while (out.trimEnd().endsWith("}") && count(out, "}") > count(out, "{")) out = out.trimEnd().slice(0, -1).trimEnd();
  if (out !== reason) log(`Trimmed "${reason.slice(out.length).trim()}" from the end of a model's escalation reason (${where})`);
  return out;
}

/** Markdown to plain words: drops emphasis markers, list bullets and heading hashes, keeps the words in order. */
export function markdownToText(md: string): string {
  return md
    .split("\n")
    .map((line) => line.replace(/^\s{0,3}#{1,6}\s+/, "").replace(/^\s*(?:[-*+]|\d+\.)\s+/, ""))
    .join("\n")
    .replace(/\*\*|__/g, "");
}

/** HTML to plain words. Hidden elements are kept on purpose: lint needs to see what a crawler or model would see. */
export function htmlToText(html: string): string {
  const root = parseHtml(html, { blockTextElements: { script: false, style: false } });
  const body = root.querySelector("body") ?? root;
  return body.structuredText;
}

/** Stands where hidden words were, so nothing that spans them reads as one sentence. */
const HIDDEN = "\uFFFC";
const HIDDEN_TAGS = "del, s, strike, template, noscript, [hidden]";
const HIDDEN_STYLE = /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*(?:hidden|collapse)|(?:opacity|font-size)\s*:\s*0*\.?0+(?![\d.])|text-decoration(?:-line)?\s*:[^;]*line-through)/i;

/**
 * A web page with the words nobody sees on it, or sees crossed out, taken out. Null when it has none. It reads the page's
 * own markup, not its style sheets or scripts.
 */
export function shownHtml(html: string): string | null {
  const root = parseHtml(html, { blockTextElements: { script: false, style: false } });
  const hidden = [...root.querySelectorAll(HIDDEN_TAGS), ...root.querySelectorAll("[style]").filter((e) => HIDDEN_STYLE.test(e.getAttribute("style") ?? ""))];
  // A hidden full sentence leaves its period, so the visible one after it still starts a sentence.
  for (const e of hidden) e.set_content(/[.!?]\s*$/.test(e.text) ? `${HIDDEN}.` : HIDDEN);
  return hidden.length ? root.toString() : null;
}

export interface PdfPage {
  text: string;
  /** Holds a picture and no words, so whatever it says can't be read. */
  picture: boolean;
}

/** Whether there is anything to read: one letter or digit is enough. */
export const hasWords = (text: string) => /[\p{L}\p{N}]/u.test(text);

/** A PDF's text, page by page. */
export async function pdfPages(bytes: Uint8Array): Promise<PdfPage[]> {
  const { extractText: pdfText, getDocumentProxy, getResolvedPDFJS } = await import("unpdf");
  const pdf = await getDocumentProxy(bytes);
  const { text } = await pdfText(pdf, { mergePages: false });
  const { OPS } = await getResolvedPDFJS();
  const paintsImage = new Set(Object.entries(OPS).flatMap(([name, op]) => (/^paint(Inline)?Image/.test(name) ? [op] : [])));
  return Promise.all(
    text.map(async (words, i) => {
      if (hasWords(words)) return { text: words, picture: false };
      const { fnArray } = await (await pdf.getPage(i + 1)).getOperatorList();
      return { text: "", picture: fnArray.some((op) => paintsImage.has(op)) };
    }),
  );
}

export async function extractText(file: string): Promise<string> {
  const format = formatOf(file);
  switch (format) {
    case "md":
      return markdownToText(await readFile(file, "utf8"));
    case "html":
      return htmlToText(await readFile(file, "utf8"));
    case "pdf": {
      const { extractText: pdfText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(new Uint8Array(await readFile(file)));
      const { text } = await pdfText(pdf, { mergePages: true });
      return text;
    }
    case "docx": {
      const mammoth = await import("mammoth");
      const { value } = await mammoth.extractRawText({ path: file });
      return value;
    }
    default:
      throw new Error(`Unsupported source format: ${file}`);
  }
}
