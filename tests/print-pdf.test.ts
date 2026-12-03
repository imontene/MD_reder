import { PDFDocument, PDFName } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { imagePpi, resolutionWarnings } from "../src/render/book-pdf.js";
import { printGeometry } from "../src/render/book.js";
import { finishPrintPdf, MARK_ROOM } from "../src/render/print-pdf.js";
import { mergeOptions, resolveMargins } from "../src/options.js";

const options = mergeOptions({ theme: "popular_science", target: "print" });
const geometry = printGeometry(options, resolveMargins(options));
const pt = (mm: number) => (mm * 72) / 25.4;

/** A sheet as Chromium prints it: `pages` pages the size of the sheet, each with a link. */
async function sheet(pages: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage([pt(geometry.sheetWidth), pt(geometry.sheetHeight)]);
    page.node.set(PDFName.of("Annots"), doc.context.obj([]));
    page.drawText(`page ${i + 1}`, { x: 100, y: 100 });
  }
  return doc.save();
}

const box = (page: { node: { get(name: PDFName): unknown } }, name: string) =>
  (page.node.get(PDFName.of(name)) as { asArray(): { asNumber(): number }[] })
    .asArray()
    .map((n) => +n.asNumber().toFixed(2));

describe("finishPrintPdf", () => {
  it("cuts each page out of the sheet, by its side", async () => {
    const result = await finishPrintPdf({
      pdf: await sheet(2),
      geometry,
      cropMarks: false,
      padPages: 2,
    });
    expect(result).toMatchObject({ pages: 2, padded: 0 });
    const doc = await PDFDocument.load(result.pdf);
    const [recto, verso] = doc.getPages();
    const width = pt(geometry.trimWidth + 2 * geometry.bleed);
    const height = pt(geometry.sheetHeight);
    const shift = pt(geometry.rectoLeft);
    const b = pt(geometry.bleed);
    // Right-hand pages from the inner margin before the text; left-hand ones from the sheet's start.
    const near = (actual: number[], expected: number[]) =>
      expected.forEach((value, k) => expect(actual[k]).toBeCloseTo(value, 1));
    near(box(recto!, "MediaBox"), [shift, 0, shift + width, height]);
    expect(box(recto!, "BleedBox")).toEqual(box(recto!, "MediaBox"));
    near(box(recto!, "TrimBox"), [shift + b, b, shift + width - b, height - b]);
    near(box(verso!, "MediaBox"), [0, 0, width, height]);
    near(box(verso!, "TrimBox"), [b, b, width - b, height - b]);
    // Links do not print.
    expect(recto!.node.get(PDFName.of("Annots"))).toBeUndefined();
  });

  it("pads the book with blank pages to a multiple of padPages", async () => {
    const result = await finishPrintPdf({
      pdf: await sheet(5),
      geometry,
      cropMarks: false,
      padPages: 4,
    });
    expect(result).toMatchObject({ pages: 5, padded: 3 });
    expect((await PDFDocument.load(result.pdf)).getPageCount()).toBe(8);
  });

  it("makes room for the crop marks past the bleed", async () => {
    const result = await finishPrintPdf({
      pdf: await sheet(1),
      geometry,
      cropMarks: true,
      padPages: 1,
    });
    const page = (await PDFDocument.load(result.pdf)).getPage(0);
    const media = box(page, "MediaBox");
    const bleed = box(page, "BleedBox");
    const room = pt(MARK_ROOM);
    expect(media[0]).toBeCloseTo(bleed[0]! - room, 1);
    expect(media[1]).toBeCloseTo(-room, 1);
    expect(media[2]).toBeCloseTo(bleed[2]! + room, 1);
    expect(media[3]).toBeCloseTo(bleed[3]! + room, 1);
  });
});

describe("picture resolution", () => {
  const image = { source: "a.png", naturalWidth: 600, naturalHeight: 400, opener: false };

  it("measures pictures at their printed size", () => {
    // 600 px over 2 inches: 300 ppi.
    expect(imagePpi({ ...image, width: 192, height: 128 }, geometry)).toBeCloseTo(300);
    expect(resolutionWarnings([{ ...image, width: 192, height: 128 }], geometry)).toEqual([]);
  });

  it("warns below 300 ppi, and louder below 150", () => {
    const [soft] = resolutionWarnings([{ ...image, width: 288, height: 192 }], geometry);
    expect(soft?.message).toBe(
      'print: "a.png" prints at 200 ppi, below the 300 ppi printers ask for',
    );
    const [blurred] = resolutionWarnings([{ ...image, width: 576, height: 384 }], geometry);
    expect(blurred?.message).toMatch(/^print: "a\.png" prints at 100 ppi and will look blurred/);
  });

  it("measures an opener's picture over the page with its bleed", () => {
    // Letter with 3 mm of bleed is 8.74 × 11.24 in; a 2400 × 3000 picture covers it by height.
    const opener = { ...image, naturalWidth: 2400, naturalHeight: 3000, width: 0, height: 0 };
    expect(imagePpi({ ...opener, opener: true }, geometry)).toBeCloseTo(3000 / (285.4 / 25.4), 0);
  });
});
