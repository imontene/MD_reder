import { PDFDocument, PDFName, rgb } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { OptionsError } from "../src/options.js";
import { outputProfile, readIccProfile } from "../src/render/icc.js";
import {
  asPdf16,
  dropUnreferenced,
  markPdfX,
  pdfxXmp,
  printColour,
  removeNavigation,
  rewriteContentColour,
  SRGB_NAME,
} from "../src/render/pdfx.js";
import { iccProfile } from "./helpers.js";

describe("rewriteContentColour", () => {
  it("sets device RGB colours in sRGB and black in black ink", () => {
    expect(
      rewriteContentColour(".0431 .1333 .2 rg\n0 0 1 RG\n0 0 0 rg BT (a) Tj ET\n0 0 0 RG"),
    ).toBe(
      `/${SRGB_NAME} cs .0431 .1333 .2 sc\n/${SRGB_NAME} CS 0 0 1 SC\n0 0 0 1 k BT (a) Tj ET\n0 0 0 1 K`,
    );
    expect(rewriteContentColour("/DeviceRGB cs 1 0 0 sc")).toBe(`/${SRGB_NAME} cs 1 0 0 sc`);
  });

  it("leaves the rest of the stream as it was", () => {
    expect(
      rewriteContentColour("q 1 0 0 1 0 0 cm /Pattern cs /P1 scn 0 0 5 5 re f Q"),
    ).toBeUndefined();
    expect(rewriteContentColour("0 0 0 k 0.5 g")).toBeUndefined();
    // Strings, names and comments that read like the operator.
    expect(rewriteContentColour("(1 0 0 rg) Tj <0102> Tj % 0 0 0 rg\n/rg gs")).toBeUndefined();
    expect(rewriteContentColour("[(a\\) 1 1 1 rg) 5 (b)] TJ")).toBeUndefined();
    // Inline image data is binary.
    expect(rewriteContentColour("BI /W 1 /H 1 ID \x00 1 1 1 rg\x01 EI 1 0 0 rg")).toBe(
      `BI /W 1 /H 1 ID \x00 1 1 1 rg\x01 EI /${SRGB_NAME} cs 1 0 0 sc`,
    );
    // Too few operands, or a name among them: not a colour.
    expect(rewriteContentColour("1 0 rg /X 1 0 rg")).toBeUndefined();
  });
});

describe("ICC profiles", () => {
  it("reads the class, colour space and description of versions 2 and 4", () => {
    expect(readIccProfile(iccProfile("Coated FOGRA39"))).toEqual({
      version: 2,
      deviceClass: "prtr",
      colourSpace: "CMYK",
      description: "Coated FOGRA39",
    });
    expect(readIccProfile(iccProfile("GRACoL2013 · CRPC6", { version: 4 }))?.description).toBe(
      "GRACoL2013 · CRPC6",
    );
    expect(readIccProfile(new Uint8Array(200))).toBeUndefined();
  });

  it("takes only a printer's CMYK profile for the output intent", () => {
    expect(outputProfile(iccProfile("X"), "x.icc").colourSpace).toBe("CMYK");
    const display = iccProfile("sRGB", { colourSpace: "RGB", deviceClass: "mntr" });
    expect(() => outputProfile(display, "srgb.icc")).toThrow(OptionsError);
    expect(() => outputProfile(display, "srgb.icc")).toThrow(/is a RGB mntr profile/);
    expect(() => outputProfile(new Uint8Array(10), "a.icc")).toThrow(/is not an ICC profile/);
  });
});

/** A one-page PDF with a coloured and a black rectangle, as raw (saved) content streams. */
async function colouredPdf(): Promise<PDFDocument> {
  const doc = await PDFDocument.create();
  doc.setTitle("Libro");
  const page = doc.addPage([200, 200]);
  page.drawRectangle({ x: 10, y: 10, width: 50, height: 50, color: rgb(0.2, 0.4, 0.6) });
  page.drawRectangle({ x: 70, y: 10, width: 50, height: 50, color: rgb(0, 0, 0) });
  // A shading and a transparency group in DeviceRGB, as Chromium writes them.
  const shading = doc.context.obj({
    ShadingType: 2,
    ColorSpace: "DeviceRGB",
    Coords: [0, 0, 1, 0],
    Function: { FunctionType: 2, Domain: [0, 1], C0: [0, 0, 0], C1: [1, 1, 1], N: 1 },
  });
  const group = doc.context.obj({ Type: "Group", S: "Transparency", CS: "DeviceRGB" });
  doc.context.register(doc.context.obj({ PatternType: 2, Shading: shading }));
  doc.context.register(group);
  return PDFDocument.load(await doc.save());
}

const contentText = async (doc: PDFDocument) => {
  const { decodePDFRawStream, PDFRawStream } = await import("pdf-lib");
  let text = "";
  for (const [, object] of doc.context.enumerateIndirectObjects()) {
    if (object instanceof PDFRawStream && !object.dict.get(PDFName.of("N"))) {
      text += Buffer.from(decodePDFRawStream(object).decode()).toString("latin1");
    }
  }
  return text;
};

describe("printColour", () => {
  it("leaves no device RGB in content streams or colour spaces", async () => {
    const doc = await colouredPdf();
    expect(await contentText(doc)).toMatch(/0\.2 0\.4 0\.6 rg/);
    const result = await printColour(doc);
    expect(result).toEqual({ streams: 1, spaces: 2 });

    const saved = await PDFDocument.load(await doc.save());
    const text = await contentText(saved);
    expect(text).toContain(`/${SRGB_NAME} cs 0.2 0.4 0.6 sc`);
    expect(text).toContain("0 0 0 1 k");
    expect(text).not.toMatch(/\brg\b/);
    const raw = Buffer.from(await saved.save({ useObjectStreams: false })).toString("latin1");
    expect(raw).not.toMatch(/\/(ColorSpace|CS) \/DeviceRGB/);
    const spaces = saved.getPage(0).node.Resources()!.lookup(PDFName.of("ColorSpace"));
    expect(String(spaces)).toMatch(new RegExp(`/${SRGB_NAME} \\d+ 0 R`));
    expect(raw).toMatch(/\[ \/ICCBased \d+ 0 R \]/);
  });
});

describe("PDF/X-4 marking", () => {
  it("adds the output intent, Info and XMP that agree, an identifier and version 1.6", async () => {
    const doc = await colouredPdf();
    const source = await doc.save();
    await markPdfX(
      doc,
      {
        profile: iccProfile("Coated FOGRA39"),
        condition: "FOGRA39",
        info: "Coated FOGRA39",
        title: "Libro <de> prueba & más",
        author: "Autora B",
        creator: "mdrender 3.1.0",
      },
      source,
    );
    const pdf = asPdf16(await doc.save({ useObjectStreams: false }));
    const raw = Buffer.from(pdf).toString("latin1");
    expect(raw.startsWith("%PDF-1.6")).toBe(true);
    expect(raw).toMatch(/\/S \/GTS_PDFX/);
    expect(raw).toContain("/OutputConditionIdentifier (FOGRA39)");
    expect(raw).toMatch(/\/Trapped \/False/);
    expect(raw).toMatch(/\/ID \[ <[0-9A-F]{32}> <[0-9A-F]{32}> \]/i);
    expect(raw).toContain("<pdfxid:GTS_PDFXVersion>PDF/X-4</pdfxid:GTS_PDFXVersion>");
    // The XMP packet is UTF-8.
    expect(Buffer.from(pdf).toString("utf8")).toContain("Libro &lt;de&gt; prueba &amp; más");

    const saved = await PDFDocument.load(pdf, { updateMetadata: false });
    expect(saved.getTitle()).toBe("Libro <de> prueba & más");
    expect(saved.getAuthor()).toBe("Autora B");
    expect(saved.getCreator()).toBe("mdrender 3.1.0");
    // The same source gives the same identifiers.
    const again = await colouredPdf();
    await markPdfX(
      again,
      { profile: iccProfile("X"), condition: "X", info: "X", title: "T", creator: "c" },
      source,
    );
    expect(Buffer.from(await again.save()).toString("latin1")).toContain(
      raw.match(/uuid:[0-9a-f-]+/)![0],
    );
  });

  it("writes an XMP packet with matching dates", () => {
    const xmp = pdfxXmp({
      title: "T",
      creator: "c",
      producer: "p",
      date: new Date("2026-12-02T10:20:30Z"),
      documentId: "1-2",
    });
    expect(xmp).toContain("<xmp:CreateDate>2026-12-02T10:20:30Z</xmp:CreateDate>");
    expect(xmp).toContain("<xmp:ModifyDate>2026-12-02T10:20:30Z</xmp:ModifyDate>");
    expect(xmp).not.toContain("dc:creator");
  });

  it("leaves 1.7 headers it does not recognise alone", () => {
    const other = new Uint8Array(Buffer.from("%PDF-2.0\n"));
    expect(asPdf16(other)).toBe(other);
  });
});

describe("navigation and unused objects", () => {
  it("removes bookmarks, destinations and link references, then unused objects", async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage();
    const ctx = doc.context;
    const annot = ctx.register(ctx.obj({ Type: "Annot", Subtype: "Link", Rect: [0, 0, 1, 1] }));
    const objr = ctx.obj({ Type: "OBJR", Obj: annot, Pg: page.ref });
    const link = ctx.register(ctx.obj({ S: "Link", K: [0, objr] }));
    doc.catalog.set(PDFName.of("StructTreeRoot"), ctx.obj({ Type: "StructTreeRoot", K: [link] }));
    doc.catalog.set(PDFName.of("Outlines"), ctx.register(ctx.obj({ Type: "Outlines" })));
    doc.catalog.set(PDFName.of("Dests"), ctx.obj({ a: [page.ref, "Fit"] }));

    await removeNavigation(doc);
    expect(doc.catalog.get(PDFName.of("Outlines"))).toBeUndefined();
    expect(doc.catalog.get(PDFName.of("Dests"))).toBeUndefined();
    expect(String(ctx.lookup(link))).not.toContain("OBJR");
    expect(await dropUnreferenced(doc)).toBe(2); // the annotation and the outline
    expect(ctx.lookup(annot)).toBeUndefined();
  });
});
