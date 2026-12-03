import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import type { PDFDict as PDFDictType, PDFDocument, PDFObject, PDFRef as PDFRefType } from "pdf-lib";
import { readAsset, SRGB_ICC } from "../assets.js";

/**
 * Colour and PDF/X-4 marking of the printer's PDF (render/print-pdf.ts), with pdf-lib.
 *
 * Chromium (Skia) writes every flat colour with `rg`/`RG` in DeviceRGB, gradients as shading
 * patterns in DeviceRGB, and soft masks as transparency groups in DeviceRGB; its raster images are
 * already ICCBased. PDF/X-4 allows no device RGB with a CMYK output intent, so:
 *
 * - `r g b rg` becomes `/PsRGB cs r g b sc`, PsRGB being ICCBased with the sRGB profile, and the
 *   same for strokes; pure black (`0 0 0 rg`, the text) becomes `0 0 0 1 k`, black ink only;
 * - every DeviceRGB colour space of an object (shadings, groups, images) becomes the sRGB one.
 *
 * Then, for PDF/X-4: the output intent with the printer's profile, the Info dictionary and an
 * XMP stream that agree, a file identifier and a `%PDF-1.6` header.
 */

/** Resource name of the sRGB colour space added to the content streams that use colour. */
export const SRGB_NAME = "PsRGB";

type Token = { start: number; end: number; number: boolean; text: string };

const isWhite = (c: string) =>
  c === " " || c === "\n" || c === "\r" || c === "\t" || c === "\f" || c === "\0";
const isDelimiter = (c: string) => "()<>[]{}/%".includes(c);
const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;

/** Index after the literal string that opens at `i`, with nested parentheses and escapes. */
function skipLiteral(content: string, i: number): number {
  let depth = 0;
  for (; i < content.length; i++) {
    const c = content[i];
    if (c === "\\") i++;
    else if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return i + 1;
  }
  return content.length;
}

/** The replacement for an operator and its operands, if it sets device RGB. */
function replacement(operator: string, operands: Token[]): string | undefined {
  if ((operator === "rg" || operator === "RG") && operands.length === 3) {
    if (!operands.every((token) => token.number)) return undefined;
    const fill = operator === "rg";
    if (operands.every((token) => Number(token.text) === 0))
      return fill ? "0 0 0 1 k" : "0 0 0 1 K";
    const values = operands.map((token) => token.text).join(" ");
    return fill ? `/${SRGB_NAME} cs ${values} sc` : `/${SRGB_NAME} CS ${values} SC`;
  }
  if ((operator === "cs" || operator === "CS") && operands.length === 1) {
    return operands[0]!.text === "/DeviceRGB" ? `/${SRGB_NAME} ${operator}` : undefined;
  }
  return undefined;
}

/**
 * A content stream (as Latin-1 text) with its device RGB colours set in the sRGB space named
 * SRGB_NAME and pure black in black ink; undefined when it sets no device RGB colour.
 */
export function rewriteContentColour(content: string): string | undefined {
  let out = "";
  let emitted = 0;
  const operands: Token[] = [];
  const n = content.length;
  let i = 0;
  const operand = (start: number, number = false) =>
    operands.push({ start, end: i, number, text: content.slice(start, i) });

  while (i < n) {
    const c = content[i]!;
    const start = i;
    if (isWhite(c)) {
      i++;
    } else if (c === "%") {
      while (i < n && content[i] !== "\n" && content[i] !== "\r") i++;
    } else if (c === "(") {
      i = skipLiteral(content, i);
      operand(start);
    } else if (c === "<" || c === ">") {
      if (content[i + 1] === c) i += 2;
      else if (c === "<") i = content.indexOf(">", i) === -1 ? n : content.indexOf(">", i) + 1;
      else i++;
      operand(start);
    } else if ("[]{}".includes(c)) {
      i++;
      operand(start);
    } else if (c === "/") {
      i++;
      while (i < n && !isWhite(content[i]!) && !isDelimiter(content[i]!)) i++;
      operand(start);
    } else {
      while (i < n && !isWhite(content[i]!) && !isDelimiter(content[i]!)) i++;
      const word = content.slice(start, i);
      if (NUMBER.test(word)) {
        operand(start, true);
        continue;
      }
      if (word === "ID") {
        // Inline image data: binary, up to "EI" between white space.
        const end = /\sEI(?=\s|$)/g;
        end.lastIndex = i + 1;
        const found = end.exec(content);
        i = found ? found.index + found[0].length : n;
      } else {
        const text = replacement(word, operands);
        if (text !== undefined) {
          out += content.slice(emitted, operands[0]!.start) + text;
          emitted = i;
        }
      }
      operands.length = 0;
    }
  }
  return emitted === 0 ? undefined : out + content.slice(emitted);
}

export interface ColourResult {
  /** Content streams rewritten. */
  streams: number;
  /** Colour spaces of objects (shadings, groups, images) moved from DeviceRGB to sRGB. */
  spaces: number;
}

/** Sets every device RGB colour of the document in sRGB, and pure black in black ink. */
export async function printColour(doc: PDFDocument): Promise<ColourResult> {
  const { decodePDFRawStream, PDFArray, PDFDict, PDFName, PDFRawStream, PDFRef } =
    await import("pdf-lib");
  const context = doc.context;
  const srgbProfile = context.register(
    context.flateStream(readAsset(SRGB_ICC), { N: 3, Alternate: "DeviceRGB" }),
  );
  const srgb = context.register(context.obj([PDFName.of("ICCBased"), srgbProfile]));
  const Resources = PDFName.of("Resources");
  const ColorSpace = PDFName.of("ColorSpace");

  // The content streams: pages, form XObjects and tiling patterns, with their resources.
  const streams: { ref: PDFRefType; resources: () => PDFDictType }[] = [];
  for (const page of doc.getPages()) {
    page.node.normalize();
    const contents = page.node.Contents();
    const refs = contents instanceof PDFArray ? contents.asArray() : [];
    for (const ref of refs) {
      if (ref instanceof PDFRef) streams.push({ ref, resources: () => page.node.Resources()! });
    }
  }
  for (const [ref, object] of context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream)) continue;
    const dict = object.dict;
    const content =
      dict.get(PDFName.of("Subtype")) === PDFName.of("Form") ||
      dict.lookup(PDFName.of("PatternType"))?.toString() === "1";
    if (!content) continue;
    streams.push({
      ref,
      resources: () => {
        const found = dict.lookupMaybe(Resources, PDFDict);
        if (found) return found;
        const fresh = context.obj({});
        dict.set(Resources, fresh);
        return fresh;
      },
    });
  }

  let rewritten = 0;
  for (const { ref, resources } of streams) {
    const stream = context.lookup(ref);
    if (!(stream instanceof PDFRawStream)) continue;
    let text: string;
    try {
      text = Buffer.from(decodePDFRawStream(stream).decode()).toString("latin1");
    } catch {
      continue;
    }
    const changed = rewriteContentColour(text);
    if (changed === undefined) continue;
    const dict = stream.dict.clone(context);
    dict.set(PDFName.of("Filter"), PDFName.of("FlateDecode"));
    dict.delete(PDFName.of("DecodeParms"));
    context.assign(ref, PDFRawStream.of(dict, deflateSync(Buffer.from(changed, "latin1"))));
    const own = resources();
    let spaces = own.lookupMaybe(ColorSpace, PDFDict);
    if (!spaces) {
      spaces = context.obj({});
      own.set(ColorSpace, spaces);
    }
    spaces.set(PDFName.of(SRGB_NAME), srgb);
    rewritten++;
  }

  // Colour spaces held by objects: /ColorSpace of shadings, images and resources; /CS of groups.
  const DeviceRGB = PDFName.of("DeviceRGB");
  let spaces = 0;
  const visited = new Set<PDFObject>();
  const space = (value: PDFObject): PDFObject => {
    if (value === DeviceRGB) {
      spaces++;
      return srgb;
    }
    const target = value instanceof PDFRef ? context.lookup(value) : value;
    if (target instanceof PDFArray) {
      for (let k = 0; k < target.size(); k++) {
        if (target.get(k) === DeviceRGB) {
          target.set(k, srgb);
          spaces++;
        }
      }
    } else if (target instanceof PDFDict) {
      for (const [name, entry] of target.entries()) target.set(name, space(entry));
    }
    return value;
  };
  const visit = (object: PDFObject | undefined): void => {
    if (!object || visited.has(object)) return;
    visited.add(object);
    const dict = object instanceof PDFRawStream ? object.dict : object;
    if (dict instanceof PDFDict) {
      for (const [name, entry] of dict.entries()) {
        const key = name.asString();
        if (key === "/ColorSpace" || key === "/CS") dict.set(name, space(entry));
        else visit(entry);
      }
    } else if (dict instanceof PDFArray) {
      dict.asArray().forEach(visit);
    }
  };
  for (const [, object] of context.enumerateIndirectObjects()) visit(object);

  return { streams: rewritten, spaces };
}

export interface PdfxInput {
  /** The printer's CMYK ICC profile. */
  profile: Uint8Array;
  /** OutputConditionIdentifier, e.g. "FOGRA39"; and a description of it for Info. */
  condition: string;
  info: string;
  title: string;
  author?: string;
  creator: string;
}

/**
 * Bookmarks and named destinations, and the links' place in the tagged structure (the links
 * themselves leave each page in render/print-pdf.ts): none on paper.
 */
export async function removeNavigation(doc: PDFDocument): Promise<void> {
  const { PDFArray, PDFDict, PDFName } = await import("pdf-lib");
  const catalog = doc.catalog;
  for (const key of ["Outlines", "Dests", "PageMode", "OpenAction"]) {
    catalog.delete(PDFName.of(key));
  }
  const names = catalog.lookupMaybe(PDFName.of("Names"), PDFDict);
  if (names) {
    names.delete(PDFName.of("Dests"));
    if (names.keys().length === 0) catalog.delete(PDFName.of("Names"));
  }

  // Structure elements point at link annotations with object references (OBJR).
  const Kids = PDFName.of("K");
  const OBJR = PDFName.of("OBJR");
  const isObjectReference = (kid: PDFObject) => {
    const dict = doc.context.lookup(kid);
    return dict instanceof PDFDict && dict.get(PDFName.of("Type")) === OBJR;
  };
  const seen = new Set<PDFObject>();
  const walk = (object: PDFObject | undefined): void => {
    const node = object && doc.context.lookup(object);
    if (!node || seen.has(node) || !(node instanceof PDFDict)) return;
    seen.add(node);
    const kids = node.get(Kids);
    const list = kids && doc.context.lookup(kids);
    if (list instanceof PDFArray) {
      for (let k = list.size() - 1; k >= 0; k--) {
        if (isObjectReference(list.get(k))) list.remove(k);
        else walk(list.get(k));
      }
    } else if (kids && isObjectReference(kids)) {
      node.delete(Kids);
    } else {
      walk(kids);
    }
  };
  walk(catalog.get(PDFName.of("StructTreeRoot")));
}

/**
 * Drops the objects nothing refers to any more (old links, bookmarks, replaced streams): pdf-lib
 * writes every object it holds.
 */
export async function dropUnreferenced(doc: PDFDocument): Promise<number> {
  const { PDFArray, PDFDict, PDFRef, PDFStream } = await import("pdf-lib");
  const context = doc.context;
  const reached = new Set<string>();
  const stack: PDFObject[] = [context.trailerInfo.Root, context.trailerInfo.Info].filter(
    (object): object is PDFObject => object !== undefined,
  );
  while (stack.length > 0) {
    const object = stack.pop()!;
    if (object instanceof PDFRef) {
      if (reached.has(object.tag)) continue;
      reached.add(object.tag);
      const target = context.lookup(object);
      if (target) stack.push(target);
    } else if (object instanceof PDFStream) {
      stack.push(object.dict);
    } else if (object instanceof PDFDict) {
      for (const [, value] of object.entries()) stack.push(value);
    } else if (object instanceof PDFArray) {
      stack.push(...object.asArray());
    }
  }
  let dropped = 0;
  for (const [ref] of context.enumerateIndirectObjects()) {
    if (reached.has(ref.tag)) continue;
    context.delete(ref);
    dropped++;
  }
  return dropped;
}

const escapeXml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** An ISO 8601 date in UTC, as XMP writes it, to the second. */
const xmpDate = (date: Date) => date.toISOString().replace(/\.\d{3}Z$/, "Z");

/** The XMP packet of a PDF/X-4 file. */
export function pdfxXmp(meta: {
  title: string;
  author?: string;
  creator: string;
  producer: string;
  date: Date;
  documentId: string;
}): string {
  const date = xmpDate(meta.date);
  const author = meta.author
    ? `   <dc:creator><rdf:Seq><rdf:li>${escapeXml(meta.author)}</rdf:li></rdf:Seq></dc:creator>\n`
    : "";
  return (
    '<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>\n' +
    '<x:xmpmeta xmlns:x="adobe:ns:meta/">\n' +
    ' <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">\n' +
    '  <rdf:Description rdf:about=""\n' +
    '    xmlns:dc="http://purl.org/dc/elements/1.1/"\n' +
    '    xmlns:xmp="http://ns.adobe.com/xap/1.0/"\n' +
    '    xmlns:pdf="http://ns.adobe.com/pdf/1.3/"\n' +
    '    xmlns:xmpMM="http://ns.adobe.com/xap/1.0/mm/"\n' +
    '    xmlns:pdfxid="http://www.npes.org/pdfx/ns/id/">\n' +
    "   <dc:format>application/pdf</dc:format>\n" +
    `   <dc:title><rdf:Alt><rdf:li xml:lang="x-default">${escapeXml(meta.title)}</rdf:li></rdf:Alt></dc:title>\n` +
    author +
    `   <xmp:CreateDate>${date}</xmp:CreateDate>\n` +
    `   <xmp:ModifyDate>${date}</xmp:ModifyDate>\n` +
    `   <xmp:MetadataDate>${date}</xmp:MetadataDate>\n` +
    `   <xmp:CreatorTool>${escapeXml(meta.creator)}</xmp:CreatorTool>\n` +
    `   <pdf:Producer>${escapeXml(meta.producer)}</pdf:Producer>\n` +
    "   <pdf:Trapped>False</pdf:Trapped>\n" +
    `   <xmpMM:DocumentID>uuid:${meta.documentId}</xmpMM:DocumentID>\n` +
    `   <xmpMM:InstanceID>uuid:${meta.documentId}</xmpMM:InstanceID>\n` +
    "   <xmpMM:VersionID>1</xmpMM:VersionID>\n" +
    "   <xmpMM:RenditionClass>default</xmpMM:RenditionClass>\n" +
    "   <pdfxid:GTS_PDFXVersion>PDF/X-4</pdfxid:GTS_PDFXVersion>\n" +
    "  </rdf:Description>\n" +
    " </rdf:RDF>\n" +
    "</x:xmpmeta>\n" +
    '<?xpacket end="w"?>'
  );
}

/**
 * Marks the document as PDF/X-4: output intent, Info and XMP, and file identifier; the saved
 * file then goes through `asPdf16`.
 * `source` (the PDF as Chromium wrote it) seeds the document and file identifiers, so the same
 * printing gives the same identifiers.
 */
export async function markPdfX(
  doc: PDFDocument,
  input: PdfxInput,
  source: Uint8Array,
): Promise<void> {
  const { PDFHexString, PDFName, PDFRawStream, PDFString } = await import("pdf-lib");
  const context = doc.context;

  const profile = context.register(
    context.flateStream(input.profile, { N: 4, Alternate: "DeviceCMYK" }),
  );
  const intent = context.obj({
    Type: "OutputIntent",
    S: "GTS_PDFX",
    OutputConditionIdentifier: PDFString.of(input.condition),
    Info: PDFString.of(input.info),
    RegistryName: PDFString.of("http://www.color.org"),
    DestOutputProfile: profile,
  });
  doc.catalog.set(PDFName.of("OutputIntents"), context.obj([intent]));

  const date = doc.getCreationDate() ?? new Date();
  date.setMilliseconds(0);
  const producer = doc.getProducer() ?? "Skia/PDF";
  const hash = createHash("sha256").update(source).digest("hex");
  const documentId = [
    hash.slice(0, 8),
    hash.slice(8, 12),
    hash.slice(12, 16),
    hash.slice(16, 20),
    hash.slice(20, 32),
  ].join("-");

  // A fresh Info with only the keys the XMP repeats.
  context.trailerInfo.Info = context.register(context.obj({}));
  doc.setTitle(input.title);
  if (input.author) doc.setAuthor(input.author);
  doc.setCreator(input.creator);
  doc.setProducer(producer);
  doc.setCreationDate(date);
  doc.setModificationDate(date);
  (context.lookup(context.trailerInfo.Info) as PDFDictType).set(
    PDFName.of("Trapped"),
    PDFName.of("False"),
  );

  const xmp = pdfxXmp({ ...input, producer, date, documentId });
  const metadata = PDFRawStream.of(
    context.obj({ Type: "Metadata", Subtype: "XML" }),
    new Uint8Array(Buffer.from(xmp, "utf8")),
  );
  doc.catalog.set(PDFName.of("Metadata"), context.register(metadata));

  const id = PDFHexString.of(hash.slice(0, 32));
  context.trailerInfo.ID = context.obj([id, id]);
}

/**
 * The saved file with a `%PDF-1.6` header, the version PDF/X-4 is based on. pdf-lib always writes
 * 1.7; the two headers have the same length, so no offset moves.
 */
export function asPdf16(pdf: Uint8Array): Uint8Array {
  const header = Buffer.from("%PDF-1.7", "latin1");
  if (!Buffer.from(pdf.subarray(0, header.length)).equals(header)) return pdf;
  const copy = new Uint8Array(pdf);
  copy.set(Buffer.from("%PDF-1.6", "latin1"));
  return copy;
}
