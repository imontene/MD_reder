import type { PDFPage } from "pdf-lib";
import type { PrintGeometry } from "./book.js";
import {
  asPdf16,
  dropUnreferenced,
  markPdfX,
  printColour,
  removeNavigation,
  type ColourResult,
  type PdfxInput,
} from "./pdfx.js";

/**
 * The printer's PDF of a book, from the sheet Chromium printed (render/book.ts, `PrintGeometry`):
 *
 * - each page is cut out of the wider sheet: a right-hand (odd) page from the inner margin before
 *   the text, a left-hand (even) page from the outer margin before the left side column. The
 *   page's boxes move to the cut, not its content: Chromium's gradients are patterns, placed on
 *   the page and not on the content, and would stay behind if the content moved. The content is
 *   clipped to the bleed: the sheet goes on past it, into the room of the crop marks;
 * - TrimBox is the trimmed page and BleedBox the page with its bleed;
 * - with crop marks, the MediaBox grows past the bleed and the marks are drawn there;
 * - blank pages at the end bring the count to a multiple of `padPages`;
 * - links, bookmarks and named destinations are removed: paper has none, and PDF/X allows no
 *   annotations on the printed area;
 * - colours move from device RGB to sRGB, and black text to black ink (render/pdfx.ts); with
 *   `pdfx`, the file is marked PDF/X-4 with the printer's profile.
 *
 * pdf-lib is only loaded here, when a book is printed.
 */

export interface PrintPdfInput {
  pdf: Uint8Array;
  geometry: PrintGeometry;
  cropMarks: boolean;
  padPages: number;
  /** PDF/X-4 output intent and metadata; none with --pdfx none. */
  pdfx?: PdfxInput;
}

export interface PrintPdfResult {
  pdf: Uint8Array;
  /** Pages of the book, and the blank ones added at the end to reach `padPages`. */
  pages: number;
  padded: number;
  colour: ColourResult;
}

const PT_PER_MM = 72 / 25.4;
const pt = (mm: number) => mm * PT_PER_MM;

/** Crop marks: from this far outside the bleed, this long, in mm; the room they take. */
export const MARK_OFFSET = 2;
export const MARK_LENGTH = 5;
export const MARK_ROOM = MARK_OFFSET + MARK_LENGTH + 1;

export async function finishPrintPdf(input: PrintPdfInput): Promise<PrintPdfResult> {
  const { PDFDocument, PDFName, cmyk } = await import("pdf-lib");
  const g = input.geometry;
  const doc = await PDFDocument.load(input.pdf, { updateMetadata: false });
  const width = pt(g.trimWidth + 2 * g.bleed);
  const height = pt(g.sheetHeight);
  const colour = await printColour(doc);
  await removeNavigation(doc);

  const pages = doc.getPageCount();
  const padded = (input.padPages - (pages % input.padPages)) % input.padPages;
  for (let i = 0; i < padded; i++) doc.addPage([pt(g.sheetWidth), height]);

  const room = input.cropMarks ? pt(MARK_ROOM) : 0;
  doc.getPages().forEach((page, i) => {
    const shift = (i + 1) % 2 === 1 ? pt(g.rectoLeft) : 0;
    page.node.delete(PDFName.of("CropBox"));
    page.setMediaBox(shift - room, -room, width + 2 * room, height + 2 * room);
    page.setBleedBox(shift, 0, width, height);
    page.setTrimBox(shift + pt(g.bleed), pt(g.bleed), pt(g.trimWidth), pt(g.trimHeight));
    // pdf-lib's normalize gives the page an array of content streams (and an empty Annots).
    page.node.normalize();
    const clip = `q ${shift} 0 ${width} ${height} re W n`;
    page.node.wrapContentStreams(
      doc.context.register(doc.context.flateStream(clip)),
      doc.context.register(doc.context.flateStream("Q")),
    );
    if (input.cropMarks) drawCropMarks(page, shift);
    page.node.delete(PDFName.of("Annots"));
  });

  if (input.pdfx) await markPdfX(doc, input.pdfx, input.pdf);
  await dropUnreferenced(doc);
  const pdf = await doc.save();
  return { pdf: input.pdfx ? asPdf16(pdf) : pdf, pages, padded, colour };

  function drawCropMarks(page: PDFPage, shift: number): void {
    // Registration colour (every ink), hairline, outside the bleed.
    const line = { thickness: 0.25, color: cmyk(1, 1, 1, 1) };
    const b = pt(g.bleed);
    const from = pt(g.bleed + MARK_OFFSET);
    const to = pt(g.bleed + MARK_OFFSET + MARK_LENGTH);
    const trimX = [b + shift, width - b + shift];
    const trimY = [b, height - b];
    for (const x of trimX) {
      page.drawLine({ start: { x, y: b - from }, end: { x, y: b - to }, ...line });
      page.drawLine({
        start: { x, y: height - b + from },
        end: { x, y: height - b + to },
        ...line,
      });
    }
    for (const y of trimY) {
      const left = b + shift;
      const right = width - b + shift;
      page.drawLine({ start: { x: left - from, y }, end: { x: left - to, y }, ...line });
      page.drawLine({ start: { x: right + from, y }, end: { x: right + to, y }, ...line });
    }
  }
}
