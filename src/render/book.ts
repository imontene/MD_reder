import { escapeHtml } from "../html.js";
import { DEFAULT_LANG, strings } from "../i18n.js";
import type { Diagnostic } from "../diagnostics.js";
import type { Chapter } from "../markdown/env.js";
import type { Heading } from "../markdown/toc.js";
import { lengthToMm, type DocumentOptions, type Margins } from "../options.js";
import { cssString } from "./page-css.js";
import { lengthToPx, paperSizeMm, textWidthPx } from "./page.js";
import { plainAuthor } from "./template.js";

/**
 * The popular_science theme's book (theme-popular-science.css has the look): its first pages
 * (title, copyright, dedication), its contents with page numbers, and its printed pages (margins,
 * running heads with the book's and each chapter's title, folios).
 *
 * Every text comes from the front matter or from the Markdown: the theme adds none of its own
 * besides the translated labels ("Contenido", "Capítulo").
 */

/** Width of the side column and of the gap before it (the theme's --ps-side-width, --ps-gap). */
export const SIDE_WIDTH = "44mm";
export const SIDE_GAP = "7mm";

/** Ids of the dedication and the contents, which open on a right-hand page in print. */
export const DEDICATION_ID = "ps-dedication";
export const CONTENTS_ID = "ps-contents";

/** Paragraphs of a text, separated by blank lines. */
const paragraphs = (value: string, className?: string): string[] =>
  value
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p${className ? ` class="${className}"` : ""}>${escapeHtml(p)}</p>`);

/** The title page: accent bar, title, subtitle, author and publisher. Needs `title`. */
function titlePage(options: DocumentOptions): string {
  if (options.title === undefined) return "";
  const author = options.author && plainAuthor(options.author);
  return [
    `<header class="doc-header book-title">`,
    `<h1 class="doc-title">${escapeHtml(options.title)}</h1>`,
    options.subtitle ? `<p class="doc-subtitle">${escapeHtml(options.subtitle)}</p>` : "",
    author ? `<p class="book-author">${escapeHtml(author)}</p>` : "",
    options.publisher ? `<p class="book-publisher">${escapeHtml(options.publisher)}</p>` : "",
    `</header>`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** The copyright page, when any of its fields is given. */
function creditsPage(options: DocumentOptions): string {
  const { copyright, edition, isbn, credits, publisher } = options;
  if (![copyright, edition, isbn, credits].some((field) => field !== undefined)) return "";
  const heading = options.title
    ? `<em>${escapeHtml(options.title)}</em>${options.author ? ` · ${escapeHtml(plainAuthor(options.author))}` : ""}`
    : undefined;
  return [
    `<section class="book-credits">`,
    heading ? `<p class="credits-title">${heading}</p>` : "",
    ...(credits ? paragraphs(credits) : []),
    copyright ? `<p class="credits-copyright">${escapeHtml(copyright)}</p>` : "",
    edition ? `<p class="credits-edition">${escapeHtml(edition)}</p>` : "",
    isbn ? `<p class="credits-isbn">ISBN ${escapeHtml(isbn)}</p>` : "",
    publisher ? `<p class="credits-publisher">${escapeHtml(publisher)}</p>` : "",
    `</section>`,
  ]
    .filter(Boolean)
    .join("\n");
}

function dedicationPage(options: DocumentOptions): string {
  if (!options.dedication?.trim()) return "";
  return [
    `<section class="book-dedication" id="${DEDICATION_ID}">`,
    ...paragraphs(options.dedication),
    `</section>`,
  ].join("\n");
}

/**
 * The book's first pages, in order: title page (with `title`), copyright page (with `copyright`,
 * `edition`, `isbn` or `credits`) and dedication (with `dedication`). Undefined when there is
 * none of them.
 */
export function bookFront(options: DocumentOptions): string | undefined {
  const pages = [titlePage(options), creditsPage(options), dedicationPage(options)].filter(Boolean);
  return pages.length > 0 ? pages.join("\n") : undefined;
}

/** Room for a page number in the contents until the second printing writes it in. */
export const PAGE_PLACEHOLDER = "000";

const pageSlot = (id: string) =>
  `<span class="toc-page toc-page-pending" data-target="${escapeHtml(id)}">${PAGE_PLACEHOLDER}</span>`;

export interface BookTocInput {
  headings: Heading[];
  chapters: Chapter[];
  /** Deepest heading level listed: 1 lists the chapters, 2 adds their sections… */
  depth: number;
  lang?: string;
  /** Leave room for page numbers (PDF): `fillPageNumbers` writes them in. */
  pages: boolean;
}

export interface BookToc {
  html: string;
  /** The ids whose page numbers the contents show, in order. */
  targets: string[];
}

/**
 * The book's contents: the chapters with their number and title, and under each its sections
 * down to `depth`. In a PDF, each entry has room for its page number (`PAGE_PLACEHOLDER`, not
 * shown) that `fillPageNumbers` replaces once the book has been printed once.
 */
export function bookToc({ headings, chapters, depth, lang, pages }: BookTocInput): BookToc {
  const byHeading = new Map(chapters.map((chapter) => [chapter.headingId, chapter]));
  const targets: string[] = [];
  const items: string[] = [];
  let open = false;

  const entry = (id: string, number: string, html: string) => {
    if (pages) targets.push(id);
    return (
      `<a href="#${escapeHtml(id)}"><span class="toc-number">${number}</span>` +
      `<span class="toc-text">${html}</span>${pages ? pageSlot(id) : ""}</a>`
    );
  };

  for (const heading of headings) {
    if (heading.level > depth) continue;
    const chapter = heading.level === 1 ? byHeading.get(heading.id) : undefined;
    if (chapter) {
      if (open) items.push("</ol>\n</li>");
      const className = chapter.number === undefined ? "toc-chapter toc-unnumbered" : "toc-chapter";
      const number = chapter.number === undefined ? "" : String(chapter.number);
      items.push(`<li class="${className}">${entry(heading.id, number, heading.html)}\n<ol>`);
      open = true;
    } else if (heading.level > 1) {
      items.push(`<li class="toc-section">${entry(heading.id, "", heading.html)}</li>`);
    }
  }
  if (open) items.push("</ol>\n</li>");

  const html = [
    `<nav class="toc book-toc" id="${CONTENTS_ID}">`,
    `<p class="toc-title">${escapeHtml(strings(lang ?? DEFAULT_LANG).toc)}</p>`,
    `<ol class="toc-list">`,
    ...items,
    `</ol>`,
    `</nav>`,
  ]
    .join("\n")
    // A chapter without listed sections has no nested list.
    .replace(/\n<ol>\n<\/ol>\n<\/li>/g, "</li>");
  return { html, targets };
}

/**
 * Write the page numbers into the contents: `pages` maps each id to its page (from the first
 * printing, render/paginate.ts). Returns the HTML and the ids whose page was not found, which
 * keep an empty slot.
 */
export function fillPageNumbers(
  html: string,
  pages: ReadonlyMap<string, number>,
): { html: string; missing: string[] } {
  const missing: string[] = [];
  const filled = html.replace(
    /<span class="toc-page toc-page-pending" data-target="([^"]*)">000<\/span>/g,
    (_match, escaped: string) => {
      const id = unescapeAttribute(escaped);
      const page = pages.get(id);
      if (page === undefined) missing.push(id);
      return `<span class="toc-page">${page ?? ""}</span>`;
    },
  );
  return { html: filled, missing };
}

const unescapeAttribute = (value: string): string =>
  value
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

/** Widths of the text column and of text and side column together, in CSS px. */
export function bookColumnsPx(
  options: DocumentOptions,
  margin: Margins,
): { text: number; wide: number } {
  const wide = textWidthPx(options.pageSize, options.orientation === "landscape", margin);
  const text = wide - lengthToPx(SIDE_WIDTH) - lengthToPx(SIDE_GAP);
  return { text: Math.round(text), wide: Math.round(wide) };
}

export interface BookPageInput {
  options: DocumentOptions;
  margin: Margins;
  chapters: Chapter[];
  /** The printer's PDF: bleed, mirrored pages and black text (see `printGeometry`). */
  print?: PrintGeometry;
}

/** Running heads and folios: Inter in small capitals, muted; the folio in the accent. */
const HEAD_STYLE =
  `font: 600 6.8pt/1 "Inter", sans-serif; letter-spacing: 0.16em; text-transform: uppercase; ` +
  `font-feature-settings: "case"; color: #5b6670; vertical-align: bottom; padding-bottom: 9mm;`;
const folioStyle = (accent: string) =>
  `font: 600 8.5pt/1 "Inter", sans-serif; font-variant-numeric: lining-nums tabular-nums; ` +
  `color: ${accent}; vertical-align: top; padding-top: 10mm;`;

const MARGIN_BOXES = ["top-left", "top-right", "bottom-left", "bottom-right"];
const noBoxes = (boxes = MARGIN_BOXES) =>
  boxes.map((box) => `  @${box} { content: none; }\n`).join("");

/** Name of a chapter's pages: "ps-chapter-1" for the first chapter in the book, and so on. */
const chapterPage = (index: number) => `ps-chapter-${index + 1}`;

/**
 * A chapter's running head: "1 · Una regla hecha de luz", or the title of an unnumbered one;
 * the short title instead of the title when the chapter has one (`{short="…"}`).
 */
export const chapterHead = (chapter: Chapter): string => {
  const title = chapter.short ?? chapter.title;
  return chapter.number === undefined ? title : `${chapter.number} · ${title}`;
};

/** Texts to measure in the page, in one style: their widths come back in CSS px, in order. */
export interface TextMeasure {
  style: string;
  texts: string[];
}

/** Space left between the book's running head and a chapter's on one line (screen PDF), in px. */
const HEAD_GAP = 4 * (96 / 25.4);

/**
 * The running heads to measure, and the warnings for those that do not fit on one line. Chromium
 * sizes the margin boxes to their text when it fits and breaks it over two lines when it does
 * not. On screen, every page of a chapter has the book's head at the top left and the chapter's
 * at the top right: together they must fit across the text area. In the printer's PDF each head
 * is alone on its page (the book's on left-hand pages, the chapter's on right-hand ones) and
 * must fit across the page's text and side column.
 */
export function runningHeadCheck({ options, margin, chapters, print }: BookPageInput): {
  measure: TextMeasure;
  check(widths: number[]): Diagnostic[];
} {
  const running = options.runningTitle ?? options.title;
  const heads = chapters.map(chapterHead);
  const texts = running === undefined ? heads : [...heads, running];
  const room = print
    ? lengthToPx(`${print.trimWidth - print.inner - print.outer}mm`)
    : textWidthPx(options.pageSize, options.orientation === "landscape", margin);
  const prefix = print ? "print: " : "";
  const fix = (chapter: Chapter) =>
    chapter.short === undefined
      ? `give the chapter a short title: {short="…"} at the end of its "#" line`
      : "shorten its short title";
  return {
    measure: { style: HEAD_STYLE, texts },
    check(widths) {
      const diagnostics: Diagnostic[] = [];
      const runningWidth = running === undefined ? 0 : (widths[heads.length] ?? 0);
      if (print && running !== undefined && runningWidth > room) {
        diagnostics.push({
          severity: "warning",
          message:
            `${prefix}the running head "${running}" does not fit on one line; ` +
            "give the book a shorter running-title",
        });
      }
      chapters.forEach((chapter, i) => {
        const width = widths[i] ?? 0;
        const together = print
          ? width
          : width + (running === undefined ? 0 : runningWidth + HEAD_GAP);
        if (together <= room) return;
        const alone = width <= room;
        diagnostics.push({
          severity: "warning",
          message:
            `${prefix}the running head of "${chapter.title}" ` +
            (alone
              ? `does not fit on one line beside the book's "${running}"; ${fix(chapter)} or give the book a shorter running-title`
              : `does not fit on one line; ${fix(chapter)}`),
          ...(chapter.line !== undefined ? { line: chapter.line } : {}),
        });
      });
      return diagnostics;
    },
  };
}

/**
 * The printer's sheet. Chromium cannot mirror the pages (`@page :left` margins do not move the
 * text) and clips what lies outside the page area, so the book is laid out on a wider sheet:
 * outer margin, a side column, the text, a side column, outer margin. Side items go to the right
 * column on right-hand pages and to the left one on left-hand pages (class `verso`). Then
 * render/print-pdf.ts cuts each page out of that sheet: a right-hand page from the inner margin
 * before the text to the outer margin after the right column, a left-hand page from the outer
 * margin before the left column to the inner margin after the text. All lengths in mm.
 */
export interface PrintGeometry {
  /** The trimmed page. */
  trimWidth: number;
  trimHeight: number;
  bleed: number;
  /** The sheet Chromium prints. */
  sheetWidth: number;
  sheetHeight: number;
  /** Where a right-hand page's cut (with its bleed) starts on the sheet; left-hand pages: 0. */
  rectoLeft: number;
  /** Margins: top, outer, bottom, inner; and the side column with its gap. */
  top: number;
  outer: number;
  bottom: number;
  inner: number;
  reach: number;
  /** The text column. */
  text: number;
}

export function printGeometry(options: DocumentOptions, margin: Margins): PrintGeometry {
  const [trimWidth, trimHeight] = paperSizeMm(
    options.pageSize,
    options.orientation === "landscape",
  );
  const bleed = lengthToMm(options.bleed);
  const outer = lengthToMm(margin.right);
  const inner = lengthToMm(margin.left);
  const reach = lengthToMm(SIDE_WIDTH) + lengthToMm(SIDE_GAP);
  const text = trimWidth - inner - outer - reach;
  return {
    trimWidth,
    trimHeight,
    bleed,
    sheetWidth: 2 * outer + 2 * reach + text + 2 * bleed,
    sheetHeight: trimHeight + 2 * bleed,
    rectoLeft: outer + reach - inner,
    top: lengthToMm(margin.top),
    outer,
    bottom: lengthToMm(margin.bottom),
    inner,
    reach,
    text,
  };
}

const mm = (value: number) => `${+value.toFixed(3)}mm`;

/**
 * The book's page stylesheet: page geometry and accents for the theme, the `@page` margins with
 * the book's title at the top left and the folio at the bottom right, a named page per chapter
 * with the chapter's title at the top right, and the pages without running head or folio (title,
 * copyright, dedication, chapter openers; the contents keep their folio). With `print`, the
 * printer's sheet instead (`printPage`).
 */
export function bookPage({ options, margin, chapters, print }: BookPageInput): string {
  if (print) return printPage({ options, margin, chapters, print });
  const [width, height] = paperSizeMm(options.pageSize, options.orientation === "landscape");
  const accent = options.accent ?? "#0e7c7b";
  const running = options.runningTitle ?? options.title;
  const vars = [
    `--ps-paper-width: ${width}mm`,
    `--ps-paper-height: ${height}mm`,
    `--ps-margin-top: ${margin.top}`,
    `--ps-margin-right: ${margin.right}`,
    `--ps-margin-bottom: ${margin.bottom}`,
    `--ps-margin-left: ${margin.left}`,
    `--ps-side-width: ${SIDE_WIDTH}`,
    `--ps-gap: ${SIDE_GAP}`,
    ...(options.accent ? [`--ps-accent: ${options.accent}`] : []),
    ...(options.accentSecondary ? [`--ps-accent-2: ${options.accentSecondary}`] : []),
  ];
  const folio = options.pageNumbers
    ? `  @bottom-right { content: counter(page); ${folioStyle(accent)} }\n`
    : "";
  const head = running ? `  @top-left { content: ${cssString(running)}; ${HEAD_STYLE} }\n` : "";
  const rules = [
    `:root { ${vars.join("; ")}; }`,
    `@page {\n  margin: ${margin.top} ${margin.right} ${margin.bottom} ${margin.left};\n${head}${folio}}`,
    `@page ps-title {\n  margin: 0;\n${noBoxes()}}`,
    `@page ps-opener {\n  margin: 0;\n${noBoxes()}}`,
    `@page ps-credits {\n${noBoxes()}}`,
    `@page ps-dedication {\n${noBoxes()}}`,
    `@page ps-contents {\n${noBoxes(["top-left", "top-right"])}}`,
  ];
  chapters.forEach((chapter, i) => {
    rules.push(
      `@page ${chapterPage(i)} {\n  @top-right { content: ${cssString(chapterHead(chapter))}; ${HEAD_STYLE} }\n}`,
      `.chapter[id=${cssString(chapter.id)}] { page: ${chapterPage(i)}; }`,
    );
  });
  return rules.join("\n");
}

/**
 * The printer's sheet (see `PrintGeometry`): bleed around every margin, the running heads and
 * folios on the outer side of each page (`:left` and `:right`), full-bleed title page and
 * openers lined up with the right-hand page's cut, side items that swap columns on left-hand
 * pages (`verso`), blank pages (`blank-page`), and black text, which the printer's PDF turns
 * into black ink only.
 */
function printPage({ options, chapters, print: g }: Required<BookPageInput>): string {
  const accent = options.accent ?? "#0e7c7b";
  const running = options.runningTitle ?? options.title;
  const b = g.bleed;
  const vars = [
    `--ps-paper-width: ${mm(g.trimWidth)}`,
    `--ps-paper-height: ${mm(g.sheetHeight)}`,
    `--ps-side-width: ${SIDE_WIDTH}`,
    `--ps-gap: ${SIDE_GAP}`,
    `--ps-ink: #000000`,
    ...(options.accent ? [`--ps-accent: ${options.accent}`] : []),
    ...(options.accentSecondary ? [`--ps-accent-2: ${options.accentSecondary}`] : []),
  ];
  const head = (box: string, text: string | undefined) =>
    text ? `  @${box} { content: ${cssString(text)}; ${HEAD_STYLE} }\n` : "";
  const folio = (box: string) =>
    options.pageNumbers ? `  @${box} { content: counter(page); ${folioStyle(accent)} }\n` : "";
  const reach = mm(g.reach);
  // Where the text of a full-bleed page starts and ends on the sheet: a right-hand page's
  // inner margin past its cut, and its outer margin before the sheet's edge.
  const padLeft = mm(g.rectoLeft + g.inner + b);
  const padRight = mm(g.outer + b);
  const rules = [
    `:root { ${vars.join("; ")}; }`,
    `@page {\n  size: ${mm(g.sheetWidth)} ${mm(g.sheetHeight)};\n` +
      `  margin: ${mm(g.top + b)} ${mm(g.outer + b)} ${mm(g.bottom + b)} ${mm(g.outer + b)};\n}`,
    `@page :left {\n${head("top-left", running)}${folio("bottom-left")}}`,
    `@page :right {\n${head("top-right", running)}${folio("bottom-right")}}`,
    `@page ps-title {\n  margin: 0;\n${noBoxes()}}`,
    `@page ps-opener {\n  margin: 0;\n${noBoxes()}}`,
    `@page ps-blank {\n${noBoxes()}}`,
    `@page ps-credits {\n${noBoxes()}}`,
    `@page ps-dedication {\n${noBoxes()}}`,
    `@page ps-contents {\n${noBoxes(["top-left", "top-right"])}}`,
  ];
  chapters.forEach((chapter, i) => {
    rules.push(
      `@page ${chapterPage(i)}:right {\n${head("top-right", chapterHead(chapter))}}`,
      `.chapter[id=${cssString(chapter.id)}] { page: ${chapterPage(i)}; }`,
    );
  });
  rules.push(`@media print {
  /* The text column between two side columns; the outer margins are the page's. */
  .markdown-body { padding: 0 ${reach}; }
  .chapter { padding-right: 0; }
  .book-dedication, .book-toc { width: auto; }

  .book-title {
    margin: 0 -${reach};
    height: ${mm(g.sheetHeight)};
    padding: ${mm(64 + b)} ${padRight} 0 ${padLeft};
  }
  .book-title .book-author:last-child,
  .book-title .book-publisher {
    margin-bottom: ${mm(30 + b)};
  }

  .chapter:not(.unnumbered) > .opener,
  .opener:has(> .opener-image) {
    height: ${mm(g.sheetHeight)};
    margin: 0 -${reach};
    padding: 0 ${padRight} ${mm(30 + b)} ${padLeft};
  }
  /* The picture fills a right-hand page's cut, bleed included. */
  .opener > .opener-image {
    left: ${mm(g.rectoLeft)};
    width: ${mm(g.trimWidth + 2 * b)};
  }

  /* Left-hand pages: side items in the left column. */
  .side.verso {
    float: left;
    clear: left;
    margin-right: 0;
    margin-left: -${reach};
  }
  .chapter :is(.figure, .mermaid-diagram).verso:has(> figcaption) {
    grid-template-columns: var(--ps-side-width) minmax(0, 1fr);
    margin-right: 0;
    margin-left: -${reach};
  }
  .chapter :is(.figure, .mermaid-diagram).verso:has(> figcaption) > :not(figcaption) {
    grid-column: 2;
  }
  .chapter :is(.figure, .mermaid-diagram).figure-wide.verso:has(> figcaption) > :not(figcaption) {
    grid-column: 1 / -1;
  }
  .chapter :is(.figure, .mermaid-diagram).verso > figcaption {
    grid-column: 1;
  }
  .chapter :is(.figure, .mermaid-diagram).figure-wide.verso {
    margin-right: 0;
    margin-left: -${reach};
  }
  .chapter > table.verso > caption {
    left: auto;
    right: calc(100% + var(--ps-gap));
  }

  /* A page left blank so that what follows opens on a right-hand page. */
  .blank-page {
    page: ps-blank;
    break-before: page;
    break-after: page;
    height: 1px;
  }
}`);
  return rules.join("\n");
}

/*
 * Laying out the printed book takes several printings: each one tells where things landed
 * (render/paginate.ts reads the PDF's named destinations), and the next one adds the blank pages
 * and moves the side items that the last one asks for.
 */

/** Prefix of the ids given to side items, so that the printings can tell their page. */
const LATERAL_PREFIX = "ps-l-";

/** Opening tags of the items with a place in the side column: notes, captioned or wide figures, captioned tables. */
const LATERAL_TAG =
  /<(aside) class="side|<(figure) class="(?:figure|mermaid-diagram)|<(table)>(?=\s*<caption)/g;

/** Give each side item an id ("ps-l-1", "ps-l-2"…); returns the HTML and the ids in order. */
export function markLaterals(html: string): { html: string; ids: string[] } {
  const ids: string[] = [];
  const marked = html.replace(LATERAL_TAG, (tag, aside?: string, figure?: string) => {
    const id = `${LATERAL_PREFIX}${ids.length + 1}`;
    ids.push(id);
    const name = aside ?? figure ?? "table";
    return tag.replace(`<${name}`, `<${name} id="${id}"`);
  });
  return { html: marked, ids };
}

/**
 * A last page of links to every id whose page the next step needs: Chromium writes a named
 * destination for each element a link points at. Only in the printings that measure, never in
 * the book.
 */
export function withLocator(html: string, ids: string[]): string {
  if (ids.length === 0) return html;
  const links = ids.map((id) => `<a href="#${escapeHtml(id)}">·</a>`).join(" ");
  const nav = `<nav class="locator" style="break-before: page">${links}</nav>\n`;
  const end = html.lastIndexOf("</main>");
  return end === -1 ? html + nav : html.slice(0, end) + nav + html.slice(end);
}

/** Blank pages to add (before the element with each id) and side items on left-hand pages. */
export interface PageLayout {
  blanks: string[];
  verso: string[];
}

export interface PlacedItem {
  id: string;
  /** Opens on a right-hand page (dedication, contents, chapters); else a side item. */
  recto: boolean;
}

/**
 * From the pages a printing gave (`pages`, by id), the layout of the next one: a blank page before
 * each item that must open on a right-hand page but fell on a left-hand one, counting the blank
 * pages added before it, and the side items that then fall on left-hand pages. `settled` when
 * the printing already had that layout.
 */
export function planPages(
  items: PlacedItem[],
  pages: ReadonlyMap<string, number>,
  current: PageLayout,
): { layout: PageLayout; settled: boolean } {
  const blanks = [...current.blanks];
  const verso: string[] = [];
  let added = 0;
  for (const { id, recto } of items) {
    const page = pages.get(id);
    if (page === undefined) continue;
    const at = page + added;
    if (recto && at % 2 === 0 && !blanks.includes(id)) {
      // An item that a blank page already precedes and that still falls on a left-hand page
      // gets no second one: the printings would not settle.
      blanks.push(id);
      added++;
    } else if (!recto && at % 2 === 0) {
      verso.push(id);
    }
  }
  const sameVerso =
    verso.length === current.verso.length && verso.every((id) => current.verso.includes(id));
  return { layout: { blanks, verso }, settled: added === 0 && sameVerso };
}

/** Where the opening tag of the element with this id starts and ends, if it is in the HTML. */
function openingTag(html: string, id: string): { start: number; end: number } | undefined {
  const at = html.indexOf(` id="${escapeHtml(id)}"`);
  if (at === -1) return undefined;
  return { start: html.lastIndexOf("<", at), end: html.indexOf(">", at) };
}

/** The HTML with the blank pages and left-hand side items of `layout`. */
export function applyPageLayout(html: string, layout: PageLayout): string {
  let result = html;
  for (const id of layout.verso) {
    const tag = openingTag(result, id);
    if (!tag) continue;
    const text = result.slice(tag.start, tag.end);
    const marked = text.includes(' class="')
      ? text.replace(' class="', ' class="verso ')
      : `${text} class="verso"`;
    result = result.slice(0, tag.start) + marked + result.slice(tag.end);
  }
  for (const id of layout.blanks) {
    const tag = openingTag(result, id);
    if (!tag) continue;
    result =
      result.slice(0, tag.start) + '<div class="blank-page"></div>\n' + result.slice(tag.start);
  }
  return result;
}

/** The ids of `wanted` in the order they appear in the HTML. */
export function idsInOrder(html: string, wanted: ReadonlySet<string>): string[] {
  const found: string[] = [];
  for (const match of html.matchAll(/ id="([^"]*)"/g)) {
    const id = unescapeAttribute(match[1]!);
    if (wanted.has(id)) found.push(id);
  }
  return found;
}
