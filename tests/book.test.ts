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
    expect(html).toContain('<section class="book-dedication">\n<p>A C &amp; D.</p>');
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

  it("lays diagrams out on the text column, or with the side column when wide", () => {
    const options = book();
    const { text, wide } = bookColumnsPx(options, resolveMargins(options));
    // Letter minus 24 and 22.9 mm: 169 mm; minus the side column and its gap: 118 mm.
    expect(wide).toBe(Math.round((169 * 96) / 25.4));
    expect(text).toBe(Math.round((118 * 96) / 25.4));
  });
});
