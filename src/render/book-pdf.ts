import type { Diagnostic } from "../diagnostics.js";
import {
  applyPageLayout,
  CONTENTS_ID,
  DEDICATION_ID,
  fillPageNumbers,
  idsInOrder,
  markLaterals,
  planPages,
  withLocator,
  type PageLayout,
  type PlacedItem,
  type PrintGeometry,
  type TextMeasure,
} from "./book.js";
import type { ImageMeasure } from "./browser.js";
import { destinationPages } from "./paginate.js";
import type { PdfxInput } from "./pdfx.js";
import { finishPrintPdf } from "./print-pdf.js";

/**
 * The printings of a book. A printing tells where things landed (render/paginate.ts); the next
 * one writes the page numbers into the contents and, for the printer, adds the blank pages that
 * make chapters open on right-hand pages and moves the side items of left-hand pages to the left
 * column (render/book.ts).
 */

export interface Printed {
  pdf: Uint8Array;
  blocked: string[];
  images?: ImageMeasure[];
  textWidths?: number[];
}

/** What a printing also measures: the pictures' printed sizes, the widths of some texts. */
export interface Measure {
  images?: boolean;
  texts?: TextMeasure;
}

/** Prints an HTML document with the conversion's settings. */
export type Print = (html: string, measure?: Measure) => Promise<Printed>;

/** The running heads to measure on the first printing, and the warnings from their widths. */
export interface HeadCheck {
  measure: TextMeasure;
  check(widths: number[]): Diagnostic[];
}

const headWarnings = (heads: HeadCheck | undefined, printed: Printed): Diagnostic[] =>
  heads && printed.textWidths ? heads.check(printed.textWidths) : [];

export interface BookPdf {
  pdf: Uint8Array;
  blocked: string[];
  diagnostics: Diagnostic[];
  /** For --verbose: printings made, blank pages added and so on. */
  notes: string[];
}

const missingPages = (missing: string[]): Diagnostic[] =>
  missing.map((id) => ({
    severity: "warning" as const,
    message: `contents: the page of "${id}" was not found`,
  }));

/** The screen PDF: one printing to find the pages of the contents, one with them written in. */
export async function screenBookPdf(
  print: Print,
  html: string,
  tocTargets: string[],
  heads?: HeadCheck,
): Promise<BookPdf> {
  const first = await print(html, { texts: heads?.measure });
  const warnings = headWarnings(heads, first);
  if (tocTargets.length === 0) {
    return { pdf: first.pdf, blocked: first.blocked, diagnostics: warnings, notes: [] };
  }
  const filled = fillPageNumbers(html, await destinationPages(first.pdf));
  const second = await print(filled.html);
  return {
    pdf: second.pdf,
    blocked: [...new Set([...first.blocked, ...second.blocked])],
    diagnostics: [...warnings, ...missingPages(filled.missing)],
    notes: ["contents: 2 printings"],
  };
}

export interface PrintBookInput {
  tocTargets: string[];
  /** Ids of the chapters, in order: each opens on a right-hand page. */
  chapterIds: string[];
  geometry: PrintGeometry;
  cropMarks: boolean;
  padPages: number;
  pdfx?: PdfxInput;
  heads?: HeadCheck;
}

/** Most printings that measure before the book is printed for good. */
export const MAX_MEASURES = 4;

/** Resolution below which a picture prints soft, and below which it prints visibly blurred. */
export const GOOD_PPI = 300;
export const POOR_PPI = 150;

/**
 * The printer's PDF. The first printing, with a page of links to everything that needs placing,
 * gives the pages; each next one adds the blank pages and left-hand side items that the last one
 * asks for, until a printing needs no change (at most MAX_MEASURES). Then the book is printed
 * without the links page, with the page numbers in its contents, and render/print-pdf.ts cuts
 * the pages out of the sheet.
 */
export async function printBookPdf(
  print: Print,
  html: string,
  input: PrintBookInput,
): Promise<BookPdf> {
  const marked = markLaterals(html);
  const recto = new Set([DEDICATION_ID, CONTENTS_ID, ...input.chapterIds]);
  const lateral = new Set(marked.ids);
  const items: PlacedItem[] = idsInOrder(marked.html, new Set([...recto, ...lateral])).map(
    (id) => ({ id, recto: recto.has(id) }),
  );
  const measured = [...new Set([...items.map((item) => item.id), ...input.tocTargets])];
  const blocked = new Set<string>();
  const diagnostics: Diagnostic[] = [];

  let layout: PageLayout = { blanks: [], verso: [] };
  let pages = new Map<string, number>();
  let settled = false;
  let printings = 0;
  while (!settled && printings < MAX_MEASURES) {
    const html = withLocator(applyPageLayout(marked.html, layout), measured);
    const printed = await print(html, printings === 0 ? { texts: input.heads?.measure } : {});
    if (printings === 0) diagnostics.push(...headWarnings(input.heads, printed));
    printings++;
    printed.blocked.forEach((url) => blocked.add(url));
    pages = await destinationPages(printed.pdf);
    const next = planPages(items, pages, layout);
    settled = next.settled;
    if (!settled) layout = next.layout;
  }
  if (!settled) {
    diagnostics.push({
      severity: "warning",
      message:
        `print: the pages did not settle after ${printings} printings; ` +
        "a chapter may open on a left-hand page or a side note sit in the wrong margin",
    });
  }

  const filled = fillPageNumbers(applyPageLayout(marked.html, layout), pages);
  diagnostics.push(...(input.tocTargets.length > 0 ? missingPages(filled.missing) : []));
  const final = await print(filled.html, { images: true });
  final.blocked.forEach((url) => blocked.add(url));
  diagnostics.push(...resolutionWarnings(final.images ?? [], input.geometry));

  const finished = await finishPrintPdf({
    pdf: final.pdf,
    geometry: input.geometry,
    cropMarks: input.cropMarks,
    padPages: input.padPages,
    pdfx: input.pdfx,
  });
  return {
    pdf: finished.pdf,
    blocked: [...blocked],
    diagnostics,
    notes: [
      `print: ${printings + 1} printings, ${layout.blanks.length} blank pages before openers, ` +
        `${layout.verso.length} side items on left-hand pages`,
      `print: ${finished.pages} pages` +
        (finished.padded > 0 ? ` and ${finished.padded} blank at the end` : ""),
      `print: colour in sRGB in ${finished.colour.streams} content streams and ` +
        `${finished.colour.spaces} colour spaces, black text in black ink; ` +
        (input.pdfx ? `PDF/X-4 for "${input.pdfx.condition}"` : "not PDF/X (--pdfx none)"),
    ],
  };
}

const PX_PER_MM = 96 / 25.4;

/** Resolution of a picture on paper, in pixels per inch. */
export function imagePpi(image: ImageMeasure, geometry: PrintGeometry): number {
  if (image.opener) {
    // object-fit: cover over the page with its bleed.
    const width = (geometry.trimWidth + 2 * geometry.bleed) * PX_PER_MM;
    const height = geometry.sheetHeight * PX_PER_MM;
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    return 96 / scale;
  }
  if (image.width <= 0 || image.height <= 0) return Infinity;
  return 96 * Math.min(image.naturalWidth / image.width, image.naturalHeight / image.height);
}

/** Warnings for pictures that print below GOOD_PPI. */
export function resolutionWarnings(images: ImageMeasure[], geometry: PrintGeometry): Diagnostic[] {
  const warnings: Diagnostic[] = [];
  for (const image of images) {
    const ppi = Math.round(imagePpi(image, geometry));
    if (ppi >= GOOD_PPI) continue;
    const name = image.source ? `"${image.source}"` : "a picture";
    warnings.push({
      severity: "warning",
      message:
        ppi < POOR_PPI
          ? `print: ${name} prints at ${ppi} ppi and will look blurred; use a picture of at least ${GOOD_PPI} ppi at its printed size`
          : `print: ${name} prints at ${ppi} ppi, below the ${GOOD_PPI} ppi printers ask for`,
    });
  }
  return warnings;
}
