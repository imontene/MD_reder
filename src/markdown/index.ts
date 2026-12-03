import { randomBytes } from "node:crypto";
import markdownIt, { type MarkdownIt } from "markdown-it";
import anchor from "markdown-it-anchor";
import footnote from "markdown-it-footnote";
import type { Diagnostic } from "../diagnostics.js";
import { DEFAULT_LANG } from "../i18n.js";
import { alerts } from "./alerts.js";
import { codeBlocks } from "./code-blocks.js";
import { inlineChildLines, type Chapter, type MermaidBlock, type RenderEnv } from "./env.js";
import { captions } from "./captions.js";
import { chapterNotes } from "./chapter-notes.js";
import { chapters } from "./chapters.js";
import { sections, type SectionNumbering } from "./sections.js";
import { figures } from "./figures.js";
import { highlightCode } from "./highlight.js";
import { hyphenation } from "./hyphenate.js";
import { inlineLocalImages } from "./images.js";
import { keepWithHeading } from "./keep-with-heading.js";
import { math } from "./math.js";
import { mermaid } from "./mermaid.js";
import { taskLists } from "./task-lists.js";
import { collectHeadings, tocMarker, type Heading } from "./toc.js";

export interface MarkdownResult {
  /** HTML fragment for the document body; Mermaid diagrams are still placeholders. */
  html: string;
  /** Text of the first level-1 heading, if any. */
  title?: string;
  diagnostics: Diagnostic[];
  /** Mermaid sources, in document order, to render with `fillMermaid`. */
  mermaid: MermaidBlock[];
  /** Token identifying this render's placeholders (Mermaid diagrams, table of contents). */
  nonce: string;
  hasMath: boolean;
  headings: Heading[];
  /** The document has a `[[toc]]` marker (its placeholder is in `html`). */
  hasTocMarker: boolean;
  /** The book's chapters, with `chapters`; empty otherwise. */
  chapters: Chapter[];
}

export interface MarkdownOptions {
  /** Directory used to resolve relative image paths. Defaults to the current directory. */
  baseDir?: string;
  /** Document language for translated labels. Defaults to Spanish. */
  lang?: string;
  /** Insert soft hyphens in justified paragraphs, with this language's patterns. */
  hyphenate?: string;
  /** Render lone images as numbered figures, captioned with their alt text. */
  figures?: boolean;
  /** Turn labelled paragraphs next to tables and diagrams into their captions. */
  captions?: boolean;
  /** Number the sections: "1", "1.1" (plain) or "1.", "1.1." (dotted). */
  numberSections?: SectionNumbering;
  /** A book: chapters with openers, notes per chapter, boxes and side notes. */
  chapters?: boolean;
}

export function createMarkdown(): MarkdownIt {
  const md = markdownIt({
    html: true,
    linkify: true,
    typographer: false,
    highlight: highlightCode,
  });
  md.use(anchor, { tabIndex: false });
  md.use(footnote);
  md.use(taskLists);
  md.use(alerts);
  // After markdown-it-anchor and alerts: chapters need the headings' ids and the alerts.
  md.use(chapters);
  md.use(chapterNotes);
  md.use(tocMarker);
  md.use(sections);
  md.use(keepWithHeading);
  md.use(captions);
  md.use(inlineChildLines);
  // Before images are embedded: it takes the #wide mark off their src.
  md.use(figures);
  md.use(inlineLocalImages);
  // Before math and mermaid, which hand their non-code fences on to this renderer.
  md.use(codeBlocks);
  md.use(math);
  md.use(mermaid);
  md.use(hyphenation);
  return md;
}

let shared: MarkdownIt | undefined;

export function renderMarkdown(source: string, options: MarkdownOptions = {}): MarkdownResult {
  const md = (shared ??= createMarkdown());
  const env: RenderEnv = {
    baseDir: options.baseDir ?? process.cwd(),
    diagnostics: [],
    mermaid: [],
    nonce: randomBytes(8).toString("hex"),
    macros: {},
    hasMath: false,
    lang: options.lang ?? DEFAULT_LANG,
    hasTocMarker: false,
    hyphenate: options.hyphenate,
    figures: options.figures,
    captions: options.captions,
    numberSections: options.numberSections,
    chapters: options.chapters,
    chapterList: [],
  };
  const tokens = md.parse(source, env);

  let title: string | undefined;
  const h1 = tokens.findIndex((t) => t.type === "heading_open" && t.tag === "h1");
  if (h1 !== -1) {
    title = tokens[h1 + 1]?.children
      ?.filter((t) => t.type === "text" || t.type === "code_inline")
      .map((t) => t.content)
      .join("")
      .trim();
  }

  const html = md.renderer.render(tokens, md.options, env);
  // Separate diagnostics: headings are rendered a second time for the table of contents.
  const headings = collectHeadings(md, tokens, { ...env, diagnostics: [] });
  return {
    html,
    title: title || undefined,
    diagnostics: env.diagnostics,
    mermaid: env.mermaid,
    nonce: env.nonce,
    hasMath: env.hasMath,
    headings,
    hasTocMarker: env.hasTocMarker,
    chapters: env.chapterList,
  };
}
