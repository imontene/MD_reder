import { PDFDocument, PDFName, PDFNumber, PDFString } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { destinationPages } from "../src/render/paginate.js";

/** A PDF of three pages with named destinations, as Chromium writes them (the catalog's /Dests). */
async function pdfWithDests(style: "dests" | "names"): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const pages = [doc.addPage(), doc.addPage(), doc.addPage()];
  const dest = (page: number) =>
    doc.context.obj([pages[page]!.ref, PDFName.of("XYZ"), 0, PDFNumber.of(700), null]);
  if (style === "dests") {
    const dests = doc.context.obj({});
    dests.set(PDFName.of("uno"), dest(0));
    dests.set(PDFName.of("bibliograf%C3%ADa"), dest(2));
    dests.set(PDFName.of("dos"), doc.context.obj({ D: dest(1) }));
    doc.catalog.set(PDFName.of("Dests"), dests);
  } else {
    const tree = doc.context.obj({
      Names: [PDFString.of("dos"), dest(1), PDFString.of("tres"), dest(2)],
    });
    doc.catalog.set(PDFName.of("Names"), doc.context.obj({ Dests: tree }));
  }
  return doc.save();
}

describe("destinationPages", () => {
  it("reads the page of each named destination of the catalog", async () => {
    const pages = await destinationPages(await pdfWithDests("dests"));
    expect(Object.fromEntries(pages)).toEqual({ uno: 1, dos: 2, "bibliograf%C3%ADa": 3 });
  });

  it("reads a name tree of destinations too", async () => {
    const pages = await destinationPages(await pdfWithDests("names"));
    expect(Object.fromEntries(pages)).toEqual({ dos: 2, tres: 3 });
  });

  it("finds nothing in a PDF without destinations", async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    expect((await destinationPages(await doc.save())).size).toBe(0);
  });
});
