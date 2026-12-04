import { describe, expect, it } from "vitest";
import type { Chapter } from "../src/markdown/env.js";
import type { Heading } from "../src/markdown/toc.js";
import { mergeOptions, resolveMargins } from "../src/options.js";
import {
  bookColumnsPx,
  bookFront,
  bookPage,
  bookToc,
  chapterHead,
  fillPageNumbers,
  applyPageLayout,
  idsInOrder,
  markLaterals,
  planPages,
  printGeometry,
  runningHeadCheck,
  withLocator,
} from "../src/render/book.js";

const book = (fields: Record<string, unknown> = {}) =>
  mergeOptions({ theme: "popular_science", ...fields });

const chapters: Chapter[] = [
  { title: "Prólogo", id: "cap-prologo", headingId: "prologo" },
  { number: 1, title: "Una regla", id: "cap-1", headingId: "una-regla" },
  { number: 2, title: 'Lo "oscuro"', id: "cap-2", headingId: "lo-oscuro" },
];

const headings: Heading[] = [
  { level: 1, id: "prologo", html: "Prólogo" },
  { level: 1, id: "una-regla", html: "Una regla" },
  { level: 2, id: "el-cielo", html: "El cielo" },
  { level: 1, id: "lo-oscuro", html: "Lo &quot;oscuro&quot;" },
];

describe("book front pages", () => {
  it("has none without title, copyright or dedication", () => {
    expect(bookFront(book())).toBeUndefined();
  });

  it("prints the title page from the front matter only", () => {
    const html = bookFront(book({ title: "La forma", author: "Pérez^1^", publisher: "Ed." }))!;
    expect(html).toContain('<h1 class="doc-title">La forma</h1>');
    expect(html).toContain('<p class="book-author">Pérez</p>');
    expect(html).toContain('<p class="book-publisher">Ed.</p>');
    expect(html).not.toContain("doc-subtitle");
    expect(html).not.toContain("book-credits");
    expect(html).not.toContain("book-dedication");
  });

  it("adds the copyright page and the dedication when given, escaped", () => {
    const html = bookFront(
      book({
        title: "T",
        isbn: "978-0-00-000000-0",
        credits: "Diseño: <A>.\n\nIlustraciones: B.",
        dedication: "A C & D.",
      }),
    )!;
    expect(html).toContain('<p class="credits-isbn">ISBN 978-0-00-000000-0</p>');
    expect(html).toContain("<p>Diseño: &lt;A&gt;.</p>\n<p>Ilustraciones: B.</p>");
    expect(html).toContain(
      '<section class="book-dedication" id="ps-dedication">\n<p>A C &amp; D.</p>',
    );
    expect(html.indexOf("book-title")).toBeLessThan(html.indexOf("book-credits"));
    expect(html.indexOf("book-credits")).toBeLessThan(html.indexOf("book-dedication"));
  });
});

describe("book contents", () => {
  it("lists the chapters with their numbers and room for their pages", () => {
    const toc = bookToc({ headings, chapters, depth: 1, lang: "es", pages: true });
    expect(toc.targets).toEqual(["prologo", "una-regla", "lo-oscuro"]);
    expect(toc.html).toContain('<p class="toc-title">Contenido</p>');
    expect(toc.html).toContain(
      '<li class="toc-chapter"><a href="#una-regla"><span class="toc-number">1</span>' +
        '<span class="toc-text">Una regla</span>' +
        '<span class="toc-page toc-page-pending" data-target="una-regla">000</span></a></li>',
    );
    expect(toc.html).toContain('class="toc-chapter toc-unnumbered"');
    expect(toc.html).not.toContain("el-cielo");
  });

  it("nests the sections down to the depth asked, without page room for HTML", () => {
    const toc = bookToc({ headings, chapters, depth: 2, lang: "en", pages: false });
    expect(toc.targets).toEqual([]);
    expect(toc.html).toContain('<p class="toc-title">Contents</p>');
    expect(toc.html).toContain(
      '<li class="toc-section"><a href="#el-cielo"><span class="toc-number"></span>' +
        '<span class="toc-text">El cielo</span></a></li>',
    );
    expect(toc.html).not.toContain("toc-page");
  });

  it("writes the page numbers in, and reports the ones not found", () => {
    const toc = bookToc({ headings, chapters, depth: 1, pages: true });
    const filled = fillPageNumbers(
      toc.html,
      new Map([
        ["prologo", 5],
        ["una-regla", 7],
      ]),
    );
    expect(filled.html).toContain('<span class="toc-page">5</span>');
    expect(filled.html).toContain('<span class="toc-page">7</span>');
    expect(filled.html).toContain('<span class="toc-page"></span>');
    expect(filled.html).not.toContain("000");
    expect(filled.missing).toEqual(["lo-oscuro"]);
  });
});

describe("book pages", () => {
  it("draws margins, running heads and folios, with a named page per chapter", () => {
    const options = book({ title: "La forma", runningTitle: "Forma", accent: "#123456" });
    const css = bookPage({ options, margin: resolveMargins(options), chapters });
    expect(css).toContain("--ps-paper-height: 279.4mm");
    expect(css).toContain("--ps-accent: #123456");
    expect(css).toContain("margin: 24mm 22.9mm 26mm 24mm;");
    expect(css).toContain('@top-left { content: "Forma";');
    expect(css).toContain("@bottom-right { content: counter(page);");
    expect(css).toContain('@page ps-chapter-1 {\n  @top-right { content: "Prólogo";');
    expect(css).toContain('@top-right { content: "2 · Lo \\"oscuro\\"";');
    expect(css).toContain('.chapter[id="cap-2"] { page: ps-chapter-3; }');
    expect(css).toMatch(/@page ps-opener \{\n {2}margin: 0;/);
  });

  it("leaves the folio out with --no-page-numbers", () => {
    const options = book({ title: "T", pageNumbers: false });
    const css = bookPage({ options, margin: resolveMargins(options), chapters: [] });
    expect(css).not.toContain("counter(page)");
  });

  it("names unnumbered chapters by their title in the running head", () => {
    expect(chapterHead(chapters[0]!)).toBe("Prólogo");
    expect(chapterHead(chapters[1]!)).toBe("1 · Una regla");
  });

  it("puts a chapter's short title in its running head", () => {
    const short = { ...chapters[1]!, short: "Regla" };
    expect(chapterHead(short)).toBe("1 · Regla");
    const options = book({ title: "La forma" });
    const css = bookPage({ options, margin: resolveMargins(options), chapters: [short] });
    expect(css).toContain('@top-right { content: "1 · Regla";');
  });

  it("warns about running heads that do not fit on one line", () => {
    const options = book({ title: "La forma" });
    const margin = resolveMargins(options);
    const long = [
      { ...chapters[1]!, line: 3 },
      { ...chapters[2]!, short: "Oscuro", line: 9 },
    ];
    // Screen: the text area is 215.9 − 24 − 22.9 mm ≈ 637 px, shared with the book's head.
    const screen = runningHeadCheck({ options, margin, chapters: long });
    expect(screen.measure.texts).toEqual(["1 · Una regla", "2 · Oscuro", "La forma"]);
    expect(screen.measure.style).toContain('"Inter"');
    expect(screen.check([300, 300, 100])).toEqual([]);
    const [beside, alone] = screen.check([560, 700, 100]);
    expect(beside).toMatchObject({ severity: "warning", line: 3 });
    expect(beside!.message).toContain(
      '"Una regla" does not fit on one line beside the book\'s "La forma"',
    );
    expect(beside!.message).toContain('{short="…"}');
    expect(alone!.message).toMatch(
      /"Lo "oscuro"" does not fit on one line; shorten its short title$/,
    );

    // The printer's PDF: each head alone on its page, across the text and the side column.
    const print = runningHeadCheck({
      options,
      margin,
      chapters: long,
      print: printGeometry(options, margin),
    });
    expect(print.check([560, 300, 100])).toEqual([]);
    const warnings = print.check([300, 300, 900]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]!.message).toBe(
      'print: the running head "La forma" does not fit on one line; give the book a shorter running-title',
    );
  });

  it("lays diagrams out on the text column, or with the side column when wide", () => {
    const options = book();
    const { text, wide } = bookColumnsPx(options, resolveMargins(options));
    // Letter minus 24 and 22.9 mm: 169 mm; minus the side column and its gap: 118 mm.
    expect(wide).toBe(Math.round((169 * 96) / 25.4));
    expect(text).toBe(Math.round((118 * 96) / 25.4));
  });
});

describe("printer's sheet", () => {
  const options = book({ title: "La forma", runningTitle: "Forma", target: "print" });
  const margin = resolveMargins(options);
  const g = printGeometry(options, margin);

  it("lays the pages out on a sheet with a side column on each side", () => {
    expect(g.trimWidth).toBeCloseTo(215.9);
    expect(g.bleed).toBe(3);
    expect(g.reach).toBe(51);
    // Letter minus the inner (24) and outer (22.9) margins and the side column: 118 mm.
    expect(g.text).toBeCloseTo(118);
    // outer + side + text + side + outer, with the bleed on each side.
    expect(g.sheetWidth).toBeCloseTo(2 * 22.9 + 2 * 51 + 118 + 6);
    expect(g.sheetHeight).toBeCloseTo(279.4 + 6);
    // A right-hand page starts its inner margin before the text.
    expect(g.rectoLeft).toBeCloseTo(22.9 + 51 - 24);
    // Both cuts are a trimmed page with its bleed wide, and end on the sheet.
    expect(g.rectoLeft + g.trimWidth + 2 * g.bleed).toBeCloseTo(g.sheetWidth);
    expect(g.outer + g.reach + g.text + g.inner).toBeCloseTo(g.trimWidth);
  });

  it("takes the bleed from the options", () => {
    expect(printGeometry(book({ bleed: "0.125in" }), margin).bleed).toBeCloseTo(3.175);
    expect(printGeometry(book({ bleed: "0mm" }), margin).sheetHeight).toBeCloseTo(279.4);
  });

  it("puts running heads and folios on the outer side of each page", () => {
    const css = bookPage({ options, margin, chapters, print: g });
    expect(css).toContain("size: 271.8mm 285.4mm;");
    expect(css).toMatch(
      /@page :left \{\n {2}@top-left \{ content: "Forma";[^\n]*\n {2}@bottom-left/,
    );
    expect(css).toMatch(
      /@page :right \{\n {2}@top-right \{ content: "Forma";[^\n]*\n {2}@bottom-right/,
    );
    expect(css).toContain('@page ps-chapter-2:right {\n  @top-right { content: "1 · Una regla";');
    expect(css).toContain("@page ps-blank {");
    expect(css).toContain("--ps-ink: #000000");
  });
});

describe("page plan", () => {
  it("gives the side items an id each", () => {
    const html = [
      '<aside class="side">a</aside>',
      '<figure class="figure"><img></figure>',
      '<figure class="mermaid-diagram wide"></figure>',
      "<table>\n<caption>T</caption></table>",
      "<table><thead></thead></table>",
      '<aside class="box">b</aside>',
    ].join("\n");
    const marked = markLaterals(html);
    expect(marked.ids).toEqual(["ps-l-1", "ps-l-2", "ps-l-3", "ps-l-4"]);
    expect(marked.html).toContain('<aside id="ps-l-1" class="side">');
    expect(marked.html).toContain('<figure id="ps-l-2" class="figure">');
    expect(marked.html).toContain('<figure id="ps-l-3" class="mermaid-diagram wide">');
    expect(marked.html).toContain('<table id="ps-l-4">\n<caption>');
    expect(marked.html).toContain("<table><thead>");
    expect(marked.html).toContain('<aside class="box">');
  });

  it("links every id from a last page, before the end of the document", () => {
    const html = withLocator("<main>\n<p>x</p>\n</main>", ["a", 'b"c']);
    expect(html).toMatch(/<nav class="locator"[^>]*><a href="#a">·<\/a> <a href="#b&quot;c">/);
    expect(html.indexOf("</nav>")).toBeLessThan(html.indexOf("</main>"));
    expect(withLocator("<main></main>", [])).toBe("<main></main>");
  });

  it("finds ids in document order", () => {
    const html = '<p id="b"></p><p id="x"></p><p id="a&amp;"></p>';
    expect(idsInOrder(html, new Set(["a&", "b"]))).toEqual(["b", "a&"]);
  });

  const items = [
    { id: "cap-1", recto: true },
    { id: "s1", recto: false },
    { id: "cap-2", recto: true },
    { id: "s2", recto: false },
    { id: "s3", recto: false },
  ];

  it("adds a blank page before chapters that fall on a left-hand page", () => {
    const pages = new Map([
      ["cap-1", 3],
      ["s1", 4],
      ["cap-2", 6],
      ["s2", 7],
      ["s3", 8],
    ]);
    const next = planPages(items, pages, { blanks: [], verso: [] });
    // cap-2 moves to page 7 and what follows it one page on.
    expect(next.layout).toEqual({ blanks: ["cap-2"], verso: ["s1", "s2"] });
    expect(next.settled).toBe(false);
  });

  it("settles when a printing already has the layout it asks for", () => {
    const layout = { blanks: ["cap-2"], verso: ["s1", "s2"] };
    const pages = new Map([
      ["cap-1", 3],
      ["s1", 4],
      ["cap-2", 7],
      ["s2", 8],
      ["s3", 9],
    ]);
    expect(planPages(items, pages, layout)).toEqual({ layout, settled: true });
    // A side item that moved to another page changes the layout.
    pages.set("s3", 10);
    const moved = planPages(items, pages, layout);
    expect(moved.settled).toBe(false);
    expect(moved.layout.verso).toEqual(["s1", "s2", "s3"]);
  });

  it("adds one blank page before an item at most", () => {
    const pages = new Map([["cap-1", 4]]);
    const next = planPages(items, pages, { blanks: ["cap-1"], verso: [] });
    expect(next.layout.blanks).toEqual(["cap-1"]);
    expect(next.settled).toBe(true);
  });

  it("writes the layout into the HTML", () => {
    const html =
      '<section class="chapter" id="cap-2"><aside id="s1" class="side">a</aside><table id="s2">';
    const laid = applyPageLayout(html, { blanks: ["cap-2"], verso: ["s1", "s2"] });
    expect(laid).toBe(
      '<div class="blank-page"></div>\n<section class="chapter" id="cap-2">' +
        '<aside id="s1" class="verso side">a</aside><table id="s2" class="verso">',
    );
  });
});
