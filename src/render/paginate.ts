import type { PDFDict as PDFDictType } from "pdf-lib";

/**
 * Where things landed in a printed PDF. Chromium writes a named destination (the catalog's
 * /Dests) for each element some link points at, named after its `id`: the page it is on and
 * its position there. The book's contents link to every chapter and section they list, so after
 * a first printing this gives each one's page number (render/book.ts writes them in).
 *
 * pdf-lib is only loaded here, when a book is printed.
 */

/** Page number (from 1) of each named destination of the PDF, by name. */
export async function destinationPages(pdf: Uint8Array): Promise<Map<string, number>> {
  const { PDFArray, PDFDict, PDFDocument, PDFName, PDFRef, PDFString, PDFHexString } =
    await import("pdf-lib");
  const doc = await PDFDocument.load(pdf, { updateMetadata: false });
  const pageIndex = new Map(doc.getPages().map((page, i) => [page.ref.toString(), i + 1]));
  const pages = new Map<string, number>();

  const add = (name: string, value: unknown) => {
    // A destination is [page /XYZ left top zoom], or a dictionary holding it under /D.
    let target = value instanceof PDFRef ? doc.context.lookup(value) : value;
    if (target instanceof PDFDict) target = target.lookup(PDFName.of("D"));
    if (!(target instanceof PDFArray)) return;
    const page = pageIndex.get(target.get(0).toString());
    if (page !== undefined) pages.set(name, page);
  };

  // PDF 1.1 style: a dictionary in the catalog, which is what Chromium writes.
  const dests = doc.catalog.lookupMaybe(PDFName.of("Dests"), PDFDict);
  for (const [key, value] of dests?.entries() ?? []) add(key.decodeText(), value);

  // PDF 1.2 style: a name tree under /Names /Dests.
  const names = doc.catalog.lookupMaybe(PDFName.of("Names"), PDFDict);
  const tree = names?.lookupMaybe(PDFName.of("Dests"), PDFDict);
  const walk = (node: PDFDictType) => {
    const leaf = node.lookupMaybe(PDFName.of("Names"), PDFArray);
    for (let i = 0; leaf && i + 1 < leaf.size(); i += 2) {
      const key = leaf.lookup(i);
      if (key instanceof PDFString || key instanceof PDFHexString)
        add(key.decodeText(), leaf.get(i + 1));
    }
    const kids = node.lookupMaybe(PDFName.of("Kids"), PDFArray);
    for (let i = 0; kids && i < kids.size(); i++) {
      const kid = kids.lookup(i);
      if (kid instanceof PDFDict) walk(kid);
    }
  };
  if (tree) walk(tree);
  return pages;
}
