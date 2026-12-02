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
  resolveMargins,
  type DocumentOptions,
  type Margins,
  type MermaidTheme,
} from "./options.js";
import type { OutputFormat } from "./paths.js";
import { BrowserSession } from "./render/browser.js";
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
  output: string;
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

export interface RenderedDocument extends Omit<ConvertResult, "output"> {
  html: string;
  title: string;
}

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
  .markdown-body > blockquote > :is(ul, ol) li {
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

/** Themes that lay out a paper: figures and captions, labelled or numbered. */
const ARTICLE_THEMES = new Set(["academic_basic", "preprint", "open_access"]);

/**
 * Themes whose stylesheet draws the page margins, header and footer (render/page-css.ts):
 * Chrome then prints with no margins and without its own header and footer templates.
 */
export const drawsOwnPage = (theme: string): boolean =>
  isMagazineTheme(theme) || theme === "preprint" || theme === "open_access";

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
    normalizeOptions(frontMatter.data, `${input} (front matter)`, baseDir),
    settings.overrides ?? {},
  );
  const margin = resolveMargins(options);
  const themeCss = themeStylesheets(options.theme);
  const extraCss = options.css.map(readStylesheet);

  const md = renderMarkdown(frontMatter.body, {
    baseDir,
    lang: options.lang,
    // Soft hyphens only where paragraphs are justified: in the PDF.
    hyphenate: paged && options.justify ? options.lang : undefined,
    figures: ARTICLE_THEMES.has(options.theme) || isMagazineTheme(options.theme),
    captions: ARTICLE_THEMES.has(options.theme),
    numberSections: options.numberSections
      ? options.theme === "open_access"
        ? "dotted"
        : "plain"
      : undefined,
  });
  const diagnostics: Diagnostic[] = [
    ...config.warnings.map((message) => ({ severity: "warning" as const, message })),
    ...md.diagnostics,
  ];
  const notes: Note[] = [];
  const title = options.title ?? md.title ?? path.parse(input).name;

  // Table of contents: at the [[toc]] marker, or at the start with --toc.
  let body = md.html;
  const toc = buildToc(md.headings, options.tocDepth, strings(options.lang).toc);
  if (md.hasTocMarker) {
    body = body.replace(tocPlaceholder(md.nonce), () => toc);
  } else if (options.toc) {
    body = toc + body;
  }

  // Mermaid needs a real DOM to lay out diagrams, also for HTML output.
  if (md.mermaid.length > 0) {
    const session = await browsers.get();
    const theme = effectiveMermaidTheme(options);
    const fontPx = fontSizePx(options.fontSize ?? DEFAULT_FONT_SIZE);
    const room = diagramRoom(options, margin, paged);
    // Icons before the text: the shipped collections and the document's own (iconos/).
    const icons = iconCollections(baseDir);
    diagnostics.push(
      ...icons.warnings.map((message) => ({ severity: "warning" as const, message })),
    );
    withIcons(
      md.mermaid.map((b) => b.source),
      icons.collections,
    ).missing.forEach((names, i) => {
      for (const name of names)
        diagnostics.push({
          severity: "warning",
          line: md.mermaid[i]!.line,
          message: `no icon "${name.split(":")[1]}" in the icon collection "${name.split(":")[0]}"; it stays as text`,
        });
    });
    const results = await renderMermaid(session, md.mermaid, {
      icons: icons.collections,
      theme,
      widthPx: room.width,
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
  const showTitle = options.title !== undefined;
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
    titleHtml: openAccess?.front,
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
    ],
    extraCss,
  });

  diagnostics.sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
  const dependencies = [
    ...(configFile ? [configFile] : []),
    ...(options.theme.endsWith(".css") ? [options.theme] : []),
    ...options.css,
  ];
  return { html, title, diagnostics, notes, options, configFile, dependencies };
}

/** Read a Markdown file and write it as a self-contained HTML document or a PDF. */
export async function convertFile(convert: ConvertOptions): Promise<ConvertResult> {
  const output = path.resolve(convert.output);
  const browsers = convert.browsers ?? new BrowserPool(convert.browser);

  try {
    const doc = await renderDocument(convert.input, convert, browsers, convert.format === "pdf");
    const { options } = doc;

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
      const { pdf, blocked } = await session.printPdf(doc.html, {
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
      });
      for (const url of blocked) {
        const hint = /^https?:/i.test(url) ? " (use --allow-remote to download it)" : "";
        doc.diagnostics.push({
          severity: "warning",
          message: `resource not loaded: ${url}${hint}`,
        });
      }
      await writeFileAtomic(output, pdf);
    } else {
      await writeFileAtomic(output, doc.html);
    }
    return {
      output,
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
