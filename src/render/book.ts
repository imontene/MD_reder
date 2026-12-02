import { escapeHtml } from "../html.js";
import { DEFAULT_LANG, strings } from "../i18n.js";
import type { Chapter } from "../markdown/env.js";
import type { Heading } from "../markdown/toc.js";
import type { DocumentOptions, Margins } from "../options.js";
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
    `<section class="book-dedication">`,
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
    `<nav class="toc book-toc">`,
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
}

/** Running heads and folios: Inter in small capitals, muted; the folio in the accent. */
const HEAD_STYLE =
  `font: 600 6.8pt/1 "Inter", sans-serif; letter-spacing: 0.16em; text-transform: uppercase; ` +
  `font-feature-settings: "case"; color: #5b6670; vertical-align: bottom; padding-bottom: 9mm;`;
const folioStyle = (accent: string) =>
  `font: 600 8.5pt/1 "Inter", sans-serif; font-variant-numeric: lining-nums tabular-nums; ` +
  `color: ${accent}; vertical-align: top; padding-top: 10mm;`;

const NO_BOXES = ["top-left", "top-right", "bottom-right"]
  .map((box) => `  @${box} { content: none; }\n`)
  .join("");

/** Name of a chapter's pages: "ps-chapter-1" for the first chapter in the book, and so on. */
const chapterPage = (index: number) => `ps-chapter-${index + 1}`;

/** A chapter's running head: "1 · Una regla hecha de luz", or the title of an unnumbered one. */
export const chapterHead = (chapter: Chapter): string =>
  chapter.number === undefined ? chapter.title : `${chapter.number} · ${chapter.title}`;

/**
 * The book's page stylesheet: page geometry and accents for the theme, the `@page` margins with
 * the book's title at the top left and the folio at the bottom right, a named page per chapter
 * with the chapter's title at the top right, and the pages without running head or folio (title,
 * copyright, dedication, chapter openers; the contents keep their folio).
 */
export function bookPage({ options, margin, chapters }: BookPageInput): string {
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
    `@page ps-title {\n  margin: 0;\n${NO_BOXES}}`,
    `@page ps-opener {\n  margin: 0;\n${NO_BOXES}}`,
    `@page ps-credits {\n${NO_BOXES}}`,
    `@page ps-dedication {\n${NO_BOXES}}`,
    `@page ps-contents {\n  @top-left { content: none; }\n  @top-right { content: none; }\n}`,
  ];
  chapters.forEach((chapter, i) => {
    rules.push(
      `@page ${chapterPage(i)} {\n  @top-right { content: ${cssString(chapterHead(chapter))}; ${HEAD_STYLE} }\n}`,
      `.chapter[id=${cssString(chapter.id)}] { page: ${chapterPage(i)}; }`,
    );
  });
  return rules.join("\n");
}
