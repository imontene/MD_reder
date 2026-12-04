import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { findBrowser } from "./browser/detect.js";
import { findConfigFile, readConfig } from "./config.js";
import type { Diagnostic } from "./diagnostics.js";
import { extractFrontMatter } from "./frontmatter.js";
import { strings } from "./i18n.js";
import { renderMarkdown } from "./markdown/index.js";
import { buildToc, tocPlaceholder } from "./markdown/toc.js";
import {
  BUILTIN_THEMES,
  DEFAULT_FONT_SIZE,
  fontSizePx,
  isDarkTheme,
  isMagazineTheme,
  mergeOptions,
  normalizeOptions,
  OptionsError,
  PRINT_OPTIONS,
  resolveMargins,
  type DocumentOptions,
  type Margins,
  type MermaidTheme,
} from "./options.js";
import type { OutputFormat } from "./paths.js";
import {
  bookColumnsPx,
  bookFront,
  bookPage,
  bookToc,
  printGeometry,
  runningHeadCheck,
  type PrintGeometry,
} from "./render/book.js";
import { printBookPdf, screenBookPdf, type HeadCheck, type Print } from "./render/book-pdf.js";
import { outputProfile } from "./render/icc.js";
import type { PdfxInput } from "./render/pdfx.js";
import { version } from "./version.js";
import { BrowserSession, type PrintOptions } from "./render/browser.js";
import { DEFAULT_FOOTER, headerFooterTemplate } from "./render/header-footer.js";
import {
  fillMermaid,
  renderMermaid,
  type DiagramLayout,
  type SmartReport,
} from "./render/mermaid.js";
import { SMALL_SCALE } from "./render/mermaid-fit.js";
import {
  headerFooterStyle,
  isAntigravityTheme,
  mermaidThemeVariables,
} from "./render/antigravity.js";
import { fieldImage } from "./render/field.js";
import { DIAGRAM_CARD_EM, magazinePage } from "./render/magazine.js";
import { openAccessFront, openAccessPage } from "./render/open-access.js";
import { preprintPage } from "./render/preprint.js";
import { cssString } from "./render/page-css.js";
import { FONT_FAMILIES, fontStack } from "./render/fonts.js";
import { WATERMARK_CSS, watermarkHtml } from "./render/watermark.js";
import { iconCollections, withIcons } from "./render/mermaid-icons.js";
import { contentHeightPx, contentWidthPx, lengthToPx, textWidthPx } from "./render/page.js";
import { buildHtmlDocument, builtinThemeCss, densityCss, plainAuthor } from "./render/template.js";
import { writeFileAtomic } from "./write.js";

/** Settings shared by every file of a run (batch, watch or preview). */
export interface RenderSettings {
  /** Explicit browser executable. */
  browser?: string;
  /**
   * Config file to use. Undefined: look for mdrender.config.json next to the input or in a
   * parent folder. `false`: use no config file.
   */
  config?: string | false;
  /** Options from the command line; they win over front matter and the config file. */
  overrides?: Partial<DocumentOptions>;
  /**
   * Let the browser download http(s) resources (remote images, stylesheets) while printing.
   * Command line only: a document cannot grant itself network access.
   */
  allowRemote?: boolean;
}

export interface ConvertOptions extends RenderSettings {
  input: string;
  output: string;
  format: OutputFormat;
  /** Reuse a browser across conversions; without it each conversion starts its own. */
  browsers?: BrowserPool;
}

export interface ConvertResult {
  /** The file written; with --target both, the screen PDF (`outputs` has both). */
  output: string;
  outputs: string[];
  /** Problems found while rendering; the output is still written, with errors shown inline. */
  diagnostics: Diagnostic[];
  /** Details for --verbose, such as the layout chosen for each Mermaid flowchart. */
  notes: Note[];
  /** The effective options after merging config file, front matter and command line. */
  options: DocumentOptions;
  /** Config file that was applied, if any. */
  configFile?: string;
  /** Files the output depends on besides the Markdown (config file, stylesheets). */
  dependencies: string[];
}

export interface RenderedDocument extends Omit<ConvertResult, "output" | "outputs"> {
  html: string;
  title: string;
  /**
   * Ids whose page numbers the book's contents show (popular_science, PDF): the HTML has room
   * for them, written in by a second printing.
   */
  pageTargets: string[];
  /** A book (popular_science): what its printer's PDF needs. */
  book?: BookDocument;
}

/** A book's printer's version of the HTML and its sheet. */
export interface BookDocument {
  /** The HTML laid out on the printer's sheet (render/book.ts, `printPage`). */
  printHtml: string;
  geometry: PrintGeometry;
  /** Width of the laid-out text area in CSS px: on screen pages, and on the printer's sheet. */
  textWidthPx: number;
  printTextWidthPx: number;
  chapterIds: string[];
  /** The running heads to measure, on screen pages and on the printer's. */
  screenHeads: HeadCheck;
  printHeads: HeadCheck;
}

/** The printer's PDF next to the screen one: "libro.pdf" → "libro.print.pdf". */
export const printOutputPath = (output: string): string =>
  output.replace(/\.pdf$/i, "") + ".print.pdf";

/** Starts one browser on first use and keeps it for later conversions. */
export class BrowserPool {
  private session?: Promise<BrowserSession>;

  constructor(
    private readonly executable?: string,
    /** Receives notes about the browser (which one started, sandbox fallback) for --verbose. */
    private readonly log?: (message: string) => void,
  ) {}

  get(): Promise<BrowserSession> {
    if (!this.session) {
      const executablePath = findBrowser(this.executable);
      this.log?.(`browser: ${executablePath}`);
      this.session = BrowserSession.open(executablePath, undefined, () =>
        this.log?.("browser: sandbox unavailable on this system, running without it"),
      );
    }
    // A failed start is not cached: the next conversion tries again.
    this.session.catch(() => (this.session = undefined));
    return this.session;
  }

  async close(): Promise<void> {
    const session = await this.session?.catch(() => undefined);
    this.session = undefined;
    await session?.close();
  }
}

function readStylesheet(file: string): string {
  try {
    return readFileSync(file, "utf8");
  } catch {
    throw new OptionsError(`stylesheet not found: ${file}`);
  }
}

function themeStylesheets(theme: string): string[] {
  const builtin = BUILTIN_THEMES.find((name) => name === theme);
  return builtin ? builtinThemeCss(builtin) : [readStylesheet(theme)];
}

/**
 * Chrome draws the header and footer inside the top and bottom margins. Measured: below about
 * 10 mm the header touches or overlaps the first line of text (and the footer the last line).
 */
export const MIN_HEADER_FOOTER_MARGIN = "10mm";

export function headerFooterSpaceWarnings(
  margin: Margins,
  hasHeader: boolean,
  hasFooter: boolean,
): Diagnostic[] {
  const minimum = lengthToPx(MIN_HEADER_FOOTER_MARGIN);
  const warnings: Diagnostic[] = [];
  // Half a pixel of slack: "0.39in" and "10mm" are the same margin once Chrome rounds them.
  if (hasHeader && lengthToPx(margin.top) < minimum - 0.5) {
    warnings.push({
      severity: "warning",
      message:
        `the header may overlap the text: top margin is ${margin.top}, ` +
        `at least ${MIN_HEADER_FOOTER_MARGIN} is needed (e.g. --margin-top 15mm)`,
    });
  }
  if (hasFooter && lengthToPx(margin.bottom) < minimum - 0.5) {
    warnings.push({
      severity: "warning",
      message:
        `the footer may overlap the text: bottom margin is ${margin.bottom}, ` +
        `at least ${MIN_HEADER_FOOTER_MARGIN} is needed ` +
        "(e.g. --margin-bottom 15mm, or --no-page-numbers for no footer)",
    });
  }
  return warnings;
}

/**
 * Justified text in the PDF: the body's paragraphs, those directly inside a quote or an alert,
 * and bulleted and numbered list items (the same ones markdown/hyphenate.ts gives soft hyphens).
 * Tables, footnotes, the title block, the table of contents and diagram labels stay aligned
 * left, as does code inside a list item. Print only: on screen the HTML keeps ragged lines.
 */
const JUSTIFY_CSS = `@media print {
  .markdown-body > p,
  .markdown-body > blockquote > p:not(.markdown-alert-title),
  .markdown-body > :is(ul, ol) li,
  .markdown-body > blockquote > :is(ul, ol) li,
  .chapter > p,
  .chapter > blockquote:not(.epigraph) > p,
  .chapter > :is(ul, ol) li,
  .chapter > .box > p:not(.box-title),
  .notes-list p {
    text-align: justify;
  }
  /* What list items may hold besides text keeps its own alignment. */
  .markdown-body li :is(pre, table) {
    text-align: start;
  }
}`;

/** The authors as plain text: `author` without its ^1^ marks, or the names of `authors`. */
const authorText = (options: DocumentOptions): string | undefined =>
  options.author !== undefined
    ? plainAuthor(options.author)
    : options.authors?.map((author) => author.name).join(", ");

/** Themes that lay out a paper or a book: figures and captions, labelled or numbered. */
const ARTICLE_THEMES = new Set(["academic_basic", "preprint", "open_access", "popular_science"]);

/** The book theme: chapters, notes per chapter, its own first pages and contents. */
const isBookTheme = (theme: string): boolean => theme === "popular_science";

/**
 * Themes whose stylesheet draws the page margins, header and footer (render/page-css.ts):
 * Chrome then prints with no margins and without its own header and footer templates.
 */
export const drawsOwnPage = (theme: string): boolean =>
  isMagazineTheme(theme) || theme === "preprint" || theme === "open_access" || isBookTheme(theme);

/** Font size, if set, and the page's text height (used to fit images and diagrams). */
function layoutCss(options: DocumentOptions, margin: Margins): string {
  const height = contentHeightPx(options.pageSize, options.orientation === "landscape", margin);
  const family = FONT_FAMILIES[options.font];
  const labels = strings(options.lang);
  const rules = [
    `:root { --page-content-height: ${height}px; }`,
    // Labels of the captions themes number themselves, in the document's language.
    `:root { --label-figure: ${cssString(labels.figure)}; --label-table: ${cssString(labels.table)}; }`,
    `:root { --font-text: ${fontStack(options.font)}; ` +
      `--font-code: "JetBrains Mono", "${family}", "Inter", ui-monospace, monospace; }`,
  ];
  // Manrope's glyphs are taller than the headings' 1.25 line height (about 1.37 em). When a
  // heading is pushed to the next page, Chrome then repeats its text in the PDF bookmark.
  if (options.font === "manrope") rules.push("h1, h2, h3, h4, h5, h6 { line-height: 1.4; }");
  if (options.justify) rules.push(JUSTIFY_CSS);
  if (isAntigravityTheme(options.theme)) {
    rules.push(`:root { --ag-field-image: ${fieldImage(isDarkTheme(options.theme))}; }`);
  }
  if (options.fontSize) rules.push(`html { font-size: ${options.fontSize}; }`);
  return rules.join("\n");
}

/**
 * The room a diagram is laid out for, in CSS px: the text column's width and, in a PDF, the
 * page's text height minus 6 mm, as the print stylesheet allows (Infinity in HTML). In a
 * magazine theme a diagram prints inside a card, so it gets the card's inside.
 */
export function diagramRoom(
  options: DocumentOptions,
  margin: Margins,
  paged: boolean,
): { width: number; height: number } {
  const fontPx = fontSizePx(options.fontSize ?? DEFAULT_FONT_SIZE);
  const landscape = options.orientation === "landscape";
  const card = isMagazineTheme(options.theme) ? DIAGRAM_CARD_EM : { across: 0, along: 0 };
  return {
    width: contentWidthPx(options.pageSize, landscape, margin) - card.across * fontPx,
    height: paged
      ? contentHeightPx(options.pageSize, landscape, margin) -
        lengthToPx("6mm") -
        card.along * fontPx
      : Infinity,
  };
}

/** The watermarks asked for (PDF only), sized to the page's text area. */
function watermarks(options: DocumentOptions, margin: Margins): string {
  const landscape = options.orientation === "landscape";
  return watermarkHtml({
    text: options.watermark,
    field: options.watermarkField,
    widthPx: textWidthPx(options.pageSize, landscape, margin),
    heightPx: contentHeightPx(options.pageSize, landscape, margin),
    dark: isDarkTheme(options.theme),
  });
}

export interface Note {
  line?: number;
  message: string;
}

const fixed2 = (n: number) => n.toFixed(2);

/** "Mermaid autofit: wrap 300, turned LR→TB, scale 0.33 → 1.00, height 81 → 903 px". */
export function describeLayout(layout: DiagramLayout): string {
  const changes = [
    layout.wrap === undefined ? undefined : `wrap ${layout.wrap}`,
    layout.turned ? `turned ${layout.turned}` : undefined,
  ].filter(Boolean);
  const scale = `scale ${fixed2(layout.baseScale)} → ${fixed2(layout.scale)}`;
  const height = `height ${layout.baseHeight} → ${layout.height} px`;
  return changes.length === 0
    ? `Mermaid autofit: kept as written (scale ${fixed2(layout.scale)}, ${layout.tried} layouts tried)`
    : `Mermaid autofit: ${changes.join(", ")}, ${scale}, ${height} (${layout.tried} layouts tried)`;
}

/** One line for --verbose on what the smart layout did with a flowchart. */
export function describeSmart(report: SmartReport): string {
  if (!report.used) return `Mermaid smart layout: kept classic (${report.reason})`;
  return (
    `Mermaid smart layout: ${report.engine} (${report.why}), scale ${fixed2(report.baseScale)} → ` +
    `${fixed2(report.scale)}, height ${report.baseHeight} → ${report.height} px`
  );
}

/** Mermaid theme: explicit choice, else dark diagrams for the dark page theme. */
export function effectiveMermaidTheme(options: DocumentOptions): MermaidTheme {
  if (options.mermaidTheme) return options.mermaidTheme;
  if (options.theme.startsWith("antigravity")) return "base";
  return isDarkTheme(options.theme) ? "dark" : "neutral";
}

/** Front matter keys of the printer's options (`PRINT_OPTIONS`), in any spelling. */
const printKeys = (data: Record<string, unknown>): string[] =>
  Object.keys(data).filter((key) =>
    (PRINT_OPTIONS as readonly string[]).includes(
      key.replace(/[-_]([a-z])/g, (_m, c: string) => c.toUpperCase()),
    ),
  );

/** The front matter without the printer's options, which it may not set. */
function withoutPrintOptions(data: Record<string, unknown>): Record<string, unknown> {
  const ignored = new Set(printKeys(data));
  return Object.fromEntries(Object.entries(data).filter(([key]) => !ignored.has(key)));
}

/** Warnings about the printer's options: in the front matter, or without a printer's PDF. */
function printOptionWarnings(
  frontMatter: Record<string, unknown>,
  layers: Partial<DocumentOptions>[],
  options: DocumentOptions,
): Diagnostic[] {
  const warnings: Diagnostic[] = printKeys(frontMatter).map((key) => ({
    severity: "warning" as const,
    message:
      `"${key}" is ignored in the front matter: it depends on the printer, not on the book; ` +
      "set it on the command line or in mdrender.config.json",
  }));
  const given = layers.flatMap((layer) =>
    PRINT_OPTIONS.filter((key) => key !== "target" && layer[key] !== undefined),
  );
  if (options.target === "screen" && given.length > 0) {
    warnings.push({
      severity: "warning",
      message: `${[...new Set(given)].join(", ")}: only used by the printer's PDF (--target print or both)`,
    });
  }
  return warnings;
}

/**
 * Render a Markdown file to a complete HTML document. A browser is only started (through
 * `browsers`) when the document has Mermaid diagrams.
 */
export async function renderDocument(
  inputPath: string,
  settings: RenderSettings,
  browsers: BrowserPool,
  /** Printed on pages (PDF): diagrams are fitted to the page height, not only the width. */
  paged = false,
): Promise<RenderedDocument> {
  const input = path.resolve(inputPath);
  const baseDir = path.dirname(input);

  const source = await readFile(input, "utf8");
  const frontMatter = extractFrontMatter(source, input);

  const configFile =
    settings.config === false
      ? undefined
      : settings.config
        ? path.resolve(settings.config)
        : findConfigFile(baseDir);
  const config = configFile ? readConfig(configFile) : { options: {}, warnings: [] };
  const options = mergeOptions(
    config.options,
    normalizeOptions(withoutPrintOptions(frontMatter.data), `${input} (front matter)`, baseDir),
    settings.overrides ?? {},
  );
  const margin = resolveMargins(options);
  const themeCss = themeStylesheets(options.theme);
  const extraCss = options.css.map(readStylesheet);

  const book = isBookTheme(options.theme);
  const md = renderMarkdown(frontMatter.body, {
    baseDir,
    lang: options.lang,
    // Soft hyphens only where paragraphs are justified: in the PDF.
    hyphenate: paged && options.justify ? options.lang : undefined,
    figures: ARTICLE_THEMES.has(options.theme) || isMagazineTheme(options.theme),
    captions: ARTICLE_THEMES.has(options.theme),
    chapters: book,
    numberSections: options.numberSections
      ? options.theme === "open_access"
        ? "dotted"
        : "plain"
      : undefined,
  });
  const diagnostics: Diagnostic[] = [
    ...config.warnings.map((message) => ({ severity: "warning" as const, message })),
    ...printOptionWarnings(frontMatter.data, [config.options, settings.overrides ?? {}], options),
    ...md.diagnostics,
  ];
  const notes: Note[] = [];
  // A book's first "# Título" is a chapter, not the book's title.
  const title = options.title ?? (book ? undefined : md.title) ?? path.parse(input).name;

  // Table of contents: at the [[toc]] marker, or at the start with --toc.
  let body = md.html;
  const bookContents = book
    ? bookToc({
        headings: md.headings,
        chapters: md.chapters,
        depth: options.tocDepth,
        lang: options.lang,
        pages: paged,
      })
    : undefined;
  const toc =
    bookContents?.html ?? buildToc(md.headings, options.tocDepth, strings(options.lang).toc);
  const tocShown = md.hasTocMarker || options.toc;
  if (md.hasTocMarker) {
    body = body.replace(tocPlaceholder(md.nonce), () => toc);
  } else if (options.toc) {
    body = toc + body;
  }

  // Mermaid needs a real DOM to lay out diagrams, also for HTML output.
  if (md.mermaid.length > 0) {
    const session = await browsers.get();
    // A book's diagrams take the text column, or with `wide` the text and side columns.
    const columns = book ? bookColumnsPx(options, margin) : undefined;
    const theme = effectiveMermaidTheme(options);
    const fontPx = fontSizePx(options.fontSize ?? DEFAULT_FONT_SIZE);
    const room = diagramRoom(options, margin, paged);
    // Icons before the text: the shipped collections and the document's own (iconos/). Off
    // (the default), they are taken out of the text, with a note for -v.
    const icons = iconCollections(baseDir);
    const sources = md.mermaid.map((b) => b.source);
    if (options.icons) {
      diagnostics.push(
        ...icons.warnings.map((message) => ({ severity: "warning" as const, message })),
      );
      withIcons(sources, icons.collections).missing.forEach((names, i) => {
        for (const name of names)
          diagnostics.push({
            severity: "warning",
            line: md.mermaid[i]!.line,
            message: `no icon "${name.split(":")[1]}" in the icon collection "${name.split(":")[0]}"; it stays as text`,
          });
      });
    } else {
      const drawn = withIcons(sources, icons.collections);
      drawn.sources.forEach((source, i) => {
        const left = source.match(/fak:fa-/g)?.length ?? 0;
        if (left)
          notes.push({
            line: md.mermaid[i]!.line,
            message: `icons are off: ${left} left out of the diagram (--icons or icons: true draws them)`,
          });
      });
    }
    const results = await renderMermaid(session, md.mermaid, {
      icons: icons.collections,
      iconStroke: options.iconStroke,
      drawIcons: options.icons,
      iconSize: options.iconSize,
      theme,
      widthPx: columns?.text ?? room.width,
      wideWidthPx: columns?.wide,
      fontPx,
      pageHeightPx: room.height,
      autofit: options.mermaidAutofit,
      flip: options.mermaidFlip,
      layout: options.mermaidLayout,
      font: options.font,
      themeVariables: theme === "base" ? mermaidThemeVariables(options.theme) : undefined,
    });
    const filled = fillMermaid(body, md.nonce, md.mermaid, results);
    body = filled.html;
    diagnostics.push(...filled.diagnostics);
    md.mermaid.forEach((block, i) => {
      const result = results[i];
      if (!result || "error" in result) return;
      if (result.layout) notes.push({ line: block.line, message: describeLayout(result.layout) });
      if (result.smart) notes.push({ line: block.line, message: describeSmart(result.smart) });
      if (paged && result.scale !== undefined && result.scale < SMALL_SCALE) {
        diagnostics.push({
          severity: "warning",
          line: block.line,
          message:
            `Mermaid diagram printed at ${Math.round(result.scale * 100)}% of its size; ` +
            "split it or shorten its labels to make it readable",
        });
      }
    });
  }

  const watermark = paged ? watermarks(options, margin) : "";
  const bookCss = book ? bookPage({ options, margin, chapters: md.chapters }) : undefined;
  const bookFirstPages = book ? bookFront(options) : undefined;
  const showTitle = book ? bookFirstPages !== undefined : options.title !== undefined;
  const magazine = isMagazineTheme(options.theme)
    ? magazinePage({
        options,
        margin,
        baseDir,
        hasCover: showTitle,
        values: {
          title,
          author: authorText(options),
          date: options.date,
        },
      })
    : undefined;
  const preprint =
    options.theme === "preprint"
      ? preprintPage({
          options,
          margin,
          values: {
            title,
            author: authorText(options),
            date: options.date,
          },
        })
      : undefined;
  const openAccess =
    options.theme === "open_access"
      ? {
          front: openAccessFront(options, title),
          css: openAccessPage({ options, margin, title }),
        }
      : undefined;
  if (magazine) {
    diagnostics.push(...magazine.diagnostics);
    if (magazine.coverNumber !== undefined) {
      notes.push({ message: `cover: picture ${magazine.coverNumber}` });
    }
  }
  const html = buildHtmlDocument({
    title,
    body,
    math: md.hasMath,
    lang: options.lang,
    subtitle: options.subtitle,
    author: options.author ?? authorText(options),
    date: options.date,
    kicker: options.kicker,
    affiliations: options.affiliations,
    abstract: options.abstract,
    keywords: options.keywords,
    showTitle,
    titleHtml: openAccess?.front ?? bookFirstPages,
    authors: options.authors,
    headerClass: magazine?.headerClass,
    themeCss,
    font: options.font,
    beforeBody: watermark || undefined,
    layoutCss: [
      ...densityCss(options.density),
      layoutCss(options, margin),
      ...(watermark ? [WATERMARK_CSS] : []),
      ...(magazine ? [magazine.css] : []),
      ...(preprint ? [preprint] : []),
      ...(openAccess ? [openAccess.css] : []),
      ...(bookCss ? [bookCss] : []),
    ],
    extraCss,
  });

  diagnostics.sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
  const dependencies = [
    ...(configFile ? [configFile] : []),
    ...(options.theme.endsWith(".css") ? [options.theme] : []),
    ...options.css,
  ];
  const pageTargets = tocShown ? (bookContents?.targets ?? []) : [];
  let bookDocument: BookDocument | undefined;
  if (book && paged && bookCss !== undefined) {
    const geometry = printGeometry(options, margin);
    const printCss = bookPage({ options, margin, chapters: md.chapters, print: geometry });
    const landscape = options.orientation === "landscape";
    bookDocument = {
      printHtml: html.replace(
        `<style>\n${bookCss}\n</style>`,
        () => `<style>\n${printCss}\n</style>`,
      ),
      geometry,
      textWidthPx: textWidthPx(options.pageSize, landscape, margin),
      printTextWidthPx: lengthToPx(
        `${geometry.sheetWidth - 2 * (geometry.outer + geometry.bleed)}mm`,
      ),
      chapterIds: md.chapters.map((chapter) => chapter.id),
      screenHeads: runningHeadCheck({ options, margin, chapters: md.chapters }),
      printHeads: runningHeadCheck({ options, margin, chapters: md.chapters, print: geometry }),
    };
  }
  return {
    html,
    title,
    diagnostics,
    notes,
    options,
    configFile,
    dependencies,
    pageTargets,
    book: bookDocument,
  };
}

/**
 * The printer's profile and the book's metadata for PDF/X-4; undefined with --pdfx none. Without
 * a profile, a usage error says what to ask the printer for.
 */
async function pdfxInput(options: DocumentOptions, title: string): Promise<PdfxInput | undefined> {
  if (options.pdfx === "none") return undefined;
  const file = options.outputProfile;
  if (!file) {
    throw new OptionsError(
      "the printer's PDF is PDF/X-4, which needs the printer's CMYK colour profile: ask the " +
        "printer for the ICC profile of the press and paper (for example GRACoL2013 or " +
        "PSO Coated v3) and pass it with --output-profile file.icc, or use --pdfx none " +
        "for a PDF with bleed and trim boxes but no output intent",
    );
  }
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await readFile(file));
  } catch {
    throw new OptionsError(`--output-profile: ${file} not found`);
  }
  const profile = outputProfile(bytes, file);
  const description = profile.description || path.basename(file, path.extname(file));
  return {
    profile: bytes,
    condition: options.outputCondition ?? description,
    info: description,
    title,
    author: authorText(options),
    creator: `mdrender ${version}`,
  };
}

/** Read a Markdown file and write it as a self-contained HTML document or a PDF. */
export async function convertFile(convert: ConvertOptions): Promise<ConvertResult> {
  const output = path.resolve(convert.output);
  const browsers = convert.browsers ?? new BrowserPool(convert.browser);

  try {
    const doc = await renderDocument(convert.input, convert, browsers, convert.format === "pdf");
    const { options } = doc;
    if (options.target !== "screen" && (convert.format !== "pdf" || !isBookTheme(options.theme))) {
      throw new OptionsError(
        `--target ${options.target} makes a printer's PDF: it needs --theme popular_science ` +
          "and PDF output",
      );
    }
    const pdfx = options.target === "screen" ? undefined : await pdfxInput(options, doc.title);
    if (options.outputProfile && pdfx) doc.dependencies.push(options.outputProfile);
    const outputs: string[] = [];

    if (convert.format === "pdf") {
      const margin = resolveMargins(options);
      const author = authorText(options);
      const values = { title: doc.title, author, date: options.date };
      // Some themes draw margins, header and footer in their stylesheet (render/page-css.ts).
      const ownPage = drawsOwnPage(options.theme);
      const footer = ownPage
        ? undefined
        : (options.footer ?? (options.pageNumbers ? DEFAULT_FOOTER : undefined));
      const header = ownPage ? undefined : options.header;
      const hasHeaderFooter = header !== undefined || footer !== undefined;
      doc.diagnostics.push(
        ...headerFooterSpaceWarnings(margin, header !== undefined, footer !== undefined),
      );
      const pageLook = headerFooterStyle(options.theme);
      const session = await browsers.get();
      const printOptions: PrintOptions = {
        format: options.pageSize,
        landscape: options.orientation === "landscape",
        margin: ownPage ? { top: "0mm", right: "0mm", bottom: "0mm", left: "0mm" } : margin,
        headerTemplate: hasHeaderFooter
          ? headerFooterTemplate(header, values, margin, options.font, pageLook)
          : undefined,
        footerTemplate: hasHeaderFooter
          ? headerFooterTemplate(footer, values, margin, options.font, pageLook)
          : undefined,
        allowRemote: convert.allowRemote,
        textWidthPx: textWidthPx(options.pageSize, options.orientation === "landscape", margin),
        cleanSoftHyphens: options.justify,
      };
      const print =
        (overrides: Partial<PrintOptions>): Print =>
        async (html, measure) =>
          session.printPdf(html, {
            ...printOptions,
            ...overrides,
            measureImages: measure?.images,
            measureTexts: measure?.texts,
          });
      const written: { file: string; pdf: Uint8Array }[] = [];
      const blocked = new Set<string>();
      const add = (file: string, result: { pdf: Uint8Array; blocked: string[] }) => {
        written.push({ file, pdf: result.pdf });
        result.blocked.forEach((url) => blocked.add(url));
      };

      if (doc.book) {
        const { book } = doc;
        if (options.target !== "print") {
          const screen = await screenBookPdf(
            print({ textWidthPx: book.textWidthPx }),
            doc.html,
            doc.pageTargets,
            book.screenHeads,
          );
          add(output, screen);
          doc.diagnostics.push(...screen.diagnostics);
          doc.notes.push(...screen.notes.map((message) => ({ message })));
        }
        if (options.target !== "screen") {
          const sheet = book.geometry;
          const printed = await printBookPdf(
            print({
              paper: { width: `${sheet.sheetWidth}mm`, height: `${sheet.sheetHeight}mm` },
              landscape: false,
              textWidthPx: book.printTextWidthPx,
            }),
            book.printHtml,
            {
              tocTargets: doc.pageTargets,
              chapterIds: book.chapterIds,
              geometry: sheet,
              cropMarks: options.cropMarks,
              padPages: options.padPages,
              pdfx,
              heads: book.printHeads,
            },
          );
          add(printOutputPath(output), printed);
          doc.diagnostics.push(...printed.diagnostics);
          doc.notes.push(...printed.notes.map((message) => ({ message })));
        }
      } else {
        add(output, await session.printPdf(doc.html, printOptions));
      }
      for (const url of blocked) {
        const hint = /^https?:/i.test(url) ? " (use --allow-remote to download it)" : "";
        doc.diagnostics.push({
          severity: "warning",
          message: `resource not loaded: ${url}${hint}`,
        });
      }
      for (const { file, pdf } of written) await writeFileAtomic(file, pdf);
      outputs.push(...written.map(({ file }) => file));
    } else {
      await writeFileAtomic(output, doc.html);
      outputs.push(output);
    }
    return {
      output: outputs[0] ?? output,
      outputs,
      diagnostics: doc.diagnostics,
      notes: doc.notes,
      options,
      configFile: doc.configFile,
      dependencies: doc.dependencies,
    };
  } finally {
    if (!convert.browsers) await browsers.close();
  }
}
