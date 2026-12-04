import type { Env, MarkdownIt, Token } from "markdown-it";
import type { Diagnostic } from "../diagnostics.js";
import type { SectionNumbering } from "./sections.js";

export interface MermaidBlock {
  source: string;
  /** 1-based source line of the opening fence. */
  line?: number;
  /** Printed together with the heading just above it (see markdown/keep-with-heading.ts). */
  afterHeading?: boolean;
  /** Marked `mermaid wide`: laid out across the side column too. */
  wide?: boolean;
}

/** Per-document state shared by the Markdown plugins during one render. */
export interface RenderEnv extends Env {
  /** Directory that relative image paths are resolved against (the .md file's folder). */
  baseDir: string;
  diagnostics: Diagnostic[];
  /** Mermaid diagrams found in the document, rendered later in a browser. */
  mermaid: MermaidBlock[];
  /** Random token that makes Mermaid placeholders impossible to forge from Markdown. */
  nonce: string;
  /** KaTeX macros, shared by every formula so `\newcommand`/`\def` work across the document. */
  macros: Record<string, string | object>;
  /** Set when the document contains at least one formula. */
  hasMath: boolean;
  /** Document language, for translated labels (alert titles). */
  lang: string;
  /** Language whose hyphenation patterns break justified paragraphs (PDF only); see hyphenate.ts. */
  hyphenate?: string;
  /** Render lone images as numbered figures captioned with their alt text (see figures.ts). */
  figures?: boolean;
  /** Turn "**Tabla 1.** …" and "**Figura 2.** …" paragraphs into captions (see captions.ts). */
  captions?: boolean;
  /** Number the `##` and `###` headings before the back matter (see sections.ts). */
  numberSections?: SectionNumbering;
  /** Set when the document places its table of contents with a `[[toc]]` marker. */
  hasTocMarker: boolean;
  /**
   * A book (the popular_science theme): each `# Título` opens a chapter with its opener, notes
   * are printed at the end of each chapter and alerts become boxes and side notes (chapters.ts,
   * chapter-notes.ts, alerts.ts).
   */
  chapters?: boolean;
  /** The chapters found, in order (with `chapters`). */
  chapterList: Chapter[];
}

export interface Chapter {
  /** Chapter number; unset for unnumbered chapters (`# Prólogo {-}`, or after `[[backmatter]]`). */
  number?: number;
  /** Title as plain text, for the contents and the notes. */
  title: string;
  /** Short title for the running heads (`# Título {short="Corto"}`); else the title. */
  short?: string;
  /** Line of the chapter's `# Título`, for diagnostics. */
  line?: number;
  /** `id` of the chapter's `<section>`: "cap-1", or "cap-" and the heading's id when unnumbered. */
  id: string;
  /** `id` of the chapter's `h1`. */
  headingId: string;
}

/** 1-based line of a token, from markdown-it's 0-based `[start, end)` line map. */
export function tokenLine(token: Token): number | undefined {
  return token.map ? token.map[0] + 1 : undefined;
}

/** Copy each inline token's line map to its children so inline errors can report a line. */
export function inlineChildLines(md: MarkdownIt): void {
  md.core.ruler.push("inline_child_lines", (state) => {
    for (const token of state.tokens) {
      if (token.type !== "inline" || !token.map) continue;
      for (const child of token.children ?? []) child.map ??= token.map;
    }
  });
}
