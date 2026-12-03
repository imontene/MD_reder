import type { MarkdownIt, Token } from "markdown-it";
import { tokenLine, type MermaidBlock, type RenderEnv } from "./env.js";

/** Class of a caption the theme numbers itself ("Tabla 1:" before the text). */
export const NUMBERED_CAPTION_CLASS = "caption-numbered";

/** Info string of a Mermaid fence: ```` ```mermaid ```` or, across the side column too, `mermaid wide`. */
const MERMAID_INFO = /^mermaid(?:\s+(wide))?$/i;

/** A Mermaid fence, and whether it is marked `wide`; undefined for any other token. */
export function mermaidFence(token: Token | undefined): { wide: boolean } | undefined {
  if (token?.type !== "fence") return undefined;
  const match = MERMAID_INFO.exec(token.info.trim());
  return match ? { wide: match[1] !== undefined } : undefined;
}

/** Placeholder left in the HTML for diagram `index`; replaced once the browser renders it. */
export function mermaidPlaceholder(nonce: string, index: number): string {
  return `<!--mermaid:${nonce}:${index}-->`;
}

/**
 * ```` ```mermaid ```` fences are collected into `env.mermaid` and replaced by a placeholder;
 * `mermaid wide` ones also span the side column of the popular_science theme (`figure-wide`).
 * Rendering needs a real DOM, so it happens later in the browser (see render/mermaid.ts).
 */
export function mermaid(md: MarkdownIt): void {
  const fence = md.renderer.rules.fence!;
  md.renderer.rules.fence = (tokens, idx, options, rawEnv, self) => {
    const token = tokens[idx]!;
    const diagram = mermaidFence(token);
    if (!diagram) return fence(tokens, idx, options, rawEnv, self);
    const env = rawEnv as RenderEnv;
    const block: MermaidBlock = { source: token.content, line: tokenLine(token) };
    if ((token.meta as { afterHeading?: boolean } | null)?.afterHeading) block.afterHeading = true;
    if (diagram.wide) block.wide = true;
    const index = env.mermaid.push(block) - 1;
    // A caption paragraph moved here by captions.ts goes under the diagram; "Figura: …" ones are
    // numbered by the theme.
    const caption = (token.meta as { caption?: Token } | null)?.caption;
    const numbered = caption?.meta?.numbered ? ` class="${NUMBERED_CAPTION_CLASS}"` : "";
    const figcaption = caption
      ? `\n<figcaption${numbered}>${self.renderInline(caption.children ?? [], options, rawEnv)}</figcaption>`
      : "";
    const classes = diagram.wide ? "mermaid-diagram figure-wide" : "mermaid-diagram";
    return `<figure class="${classes}">${mermaidPlaceholder(env.nonce, index)}${figcaption}</figure>\n`;
  };
}
