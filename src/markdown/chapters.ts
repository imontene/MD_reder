import type { MarkdownIt, StateCore, Token } from "markdown-it";
import { escapeHtml } from "../html.js";
import { DEFAULT_LANG, strings } from "../i18n.js";
import { tokenLine, type Chapter, type RenderEnv } from "./env.js";

/**
 * Attributes at the end of a heading, as in Pandoc: `{-}` or `{.unnumbered}` (no number) and
 * `{short="Corto"}` (the short title of a book chapter's running heads), alone or together
 * (`{- short="Corto"}`). Matched against the heading's source too: an escaped `\{-}` stays text,
 * and so does a block with anything else in it.
 */
const ATTRIBUTE = String.raw`(?:-|\.unnumbered|short="[^"]*")`;
const ATTRIBUTES = String.raw`\{\s*(${ATTRIBUTE}(?:\s+${ATTRIBUTE})*)\s*\}\s*$`;
const ATTRIBUTES_SOURCE = new RegExp(String.raw`(?:^|[^\\])` + ATTRIBUTES);
const ATTRIBUTES_TEXT = new RegExp(String.raw`\s*` + ATTRIBUTES);

/** Text of a heading's inline token: its text and inline code. */
export const headingText = (inline: Token | undefined): string =>
  (inline?.children ?? [])
    .filter((child) => child.type === "text" || child.type === "code_inline")
    .map((child) => child.content)
    .join("")
    .trim();

/** The paragraph at `i` holds nothing but one image (`![alt](img.png)`). */
export function isLoneImage(tokens: Token[], i: number): boolean {
  if (tokens[i]?.type !== "paragraph_open" || tokens[i + 2]?.type !== "paragraph_close") {
    return false;
  }
  const children = tokens[i + 1]?.children?.filter(
    (child) => !(child.type === "text" && child.content.trim() === ""),
  );
  return children?.length === 1 && children[0]!.type === "image";
}

/** Index of the token closing the block opened at `open` (same type family, same level). */
function closingIndex(tokens: Token[], open: number): number {
  const { level, type } = tokens[open]!;
  const close = type.replace(/_open$/, "_close");
  for (let i = open + 1; i < tokens.length; i++) {
    if (tokens[i]!.type === close && tokens[i]!.level === level) return i;
  }
  return tokens.length - 1;
}

function html(state: StateCore, content: string, meta?: Record<string, unknown>): Token {
  const token = new state.Token("html_block", "", 0);
  token.content = content;
  if (meta) token.meta = meta;
  return token;
}

/** A dash that opens an epigraph's attribution: "— Carl Sagan". */
const ATTRIBUTION = /^\s*(?:—|―|--)/;

/**
 * Chapters of a book.
 *
 * In every theme, `{-}` or `{.unnumbered}` at the end of a heading is removed and marks the
 * heading as unnumbered (`meta.unnumbered`), which sections.ts and chapters respect;
 * `{short="Corto"}` is removed too, and gives a chapter its short title (`meta.shortTitle`).
 *
 * With `env.chapters` (the popular_science theme), each top-level `# Título` opens a
 * `<section class="chapter">` that runs to the next one, to `[[backmatter]]` or to the end. Its
 * opener is a `<header class="opener">` with:
 *
 * - "Capítulo N" (translated) for a numbered chapter;
 * - the `h1`;
 * - a lone image right after the title: the opener's picture (`p.opener-image`);
 * - a blockquote right after the title or the picture: the epigraph (`blockquote.epigraph`),
 *   whose last paragraph is its attribution (`p.epigraph-source`) when it starts with a dash.
 *
 * Chapters after `[[backmatter]]` and those marked `{-}` are not numbered. The chapters are
 * listed in `env.chapterList`.
 */
export function chapters(md: MarkdownIt): void {
  md.core.ruler.before("anchor", "heading_attributes", (state) => {
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length; i++) {
      const open = tokens[i]!;
      const inline = tokens[i + 1];
      if (open.type !== "heading_open" || !inline || !ATTRIBUTES_SOURCE.test(inline.content)) {
        continue;
      }
      const children = inline.children ?? [];
      const last = children[children.length - 1];
      const found = last?.type === "text" ? ATTRIBUTES_TEXT.exec(last.content) : null;
      if (!last || !found) continue;
      last.content = last.content.slice(0, found.index);
      if (last.content === "") children.pop();
      inline.content = inline.content.replace(ATTRIBUTES_TEXT, "");
      const items = found[1]!.match(/short="[^"]*"|\S+/g) ?? [];
      const meta: Record<string, unknown> = {};
      for (const item of items) {
        if (item === "-" || item === ".unnumbered") meta.unnumbered = true;
        const short = /^short="([^"]*)"$/.exec(item)?.[1]?.trim();
        if (short) meta.shortTitle = short;
      }
      open.meta = { ...open.meta, ...meta };
    }
  });

  md.core.ruler.after("anchor", "chapters", (state) => {
    const env = state.env as RenderEnv;
    if (!env.chapters) return;
    const label = strings(env.lang ?? DEFAULT_LANG).chapter;
    const tokens = state.tokens;
    const out: Token[] = [];
    let current: number | undefined;
    let number = 0;
    let backmatter = false;

    const close = () => {
      if (current === undefined) return;
      out.push(html(state, "</section>\n", { chapterClose: current }));
      current = undefined;
    };

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i]!;
      if (token.type === "backmatter_open" || token.type === "footnote_block_open") {
        close();
        if (token.type === "backmatter_open") backmatter = true;
        out.push(token);
        continue;
      }
      // Top-level titles: at level 0, or 1 inside the back matter's <div>.
      const top = backmatter ? 1 : 0;
      if (token.type !== "heading_open" || token.tag !== "h1" || token.level !== top) {
        out.push(token);
        continue;
      }

      close();
      // A picture just above the title was probably meant as the opener's.
      const before = out.length - 3;
      if (isLoneImage(out, before)) {
        env.diagnostics.push({
          severity: "warning",
          message: "an image right above a chapter title is not its opener: put it below the title",
          line: tokenLine(out[before]!),
        });
      }

      const headingId = String(token.attrGet("id") ?? "");
      const numbered = !backmatter && !token.meta?.unnumbered;
      const chapter: Chapter = {
        number: numbered ? ++number : undefined,
        title: headingText(tokens[i + 1]),
        ...(typeof token.meta?.shortTitle === "string" ? { short: token.meta.shortTitle } : {}),
        id: numbered ? `cap-${number}` : `cap-${headingId}`,
        headingId,
        line: tokenLine(token),
      };
      current = env.chapterList.push(chapter) - 1;
      token.meta = { ...token.meta, chapterHeading: true };

      const sectionClass = numbered ? "chapter" : "chapter unnumbered";
      const data = numbered ? ` data-chapter="${number}"` : "";
      out.push(
        html(
          state,
          `<section class="${sectionClass}" id="${escapeHtml(chapter.id)}"${data}>\n<header class="opener">\n`,
          { chapterOpen: current },
        ),
      );
      if (numbered) {
        out.push(
          html(state, `<p class="chapter-number">${escapeHtml(label)} <b>${number}</b></p>\n`),
        );
      }
      out.push(token, tokens[i + 1]!, tokens[i + 2]!);

      let next = i + 3;
      if (isLoneImage(tokens, next)) {
        const paragraph = tokens[next]!;
        paragraph.attrJoin("class", "opener-image");
        paragraph.meta = { ...paragraph.meta, openerImage: true };
        out.push(...tokens.slice(next, next + 3));
        next += 3;
      }
      const quote = tokens[next];
      if (quote?.type === "blockquote_open" && quote.level === top && !quote.meta?.alert) {
        const end = closingIndex(tokens, next);
        quote.attrJoin("class", "epigraph");
        let lastParagraph: Token | undefined;
        let lastInline: Token | undefined;
        for (let j = next + 1; j < end; j++) {
          if (tokens[j]!.type === "paragraph_open" && tokens[j]!.level === quote.level + 1) {
            lastParagraph = tokens[j];
            lastInline = tokens[j + 1];
          }
        }
        if (lastParagraph && lastInline && ATTRIBUTION.test(lastInline.content)) {
          lastParagraph.attrJoin("class", "epigraph-source");
        }
        out.push(...tokens.slice(next, end + 1));
        next = end + 1;
      }
      out.push(html(state, "</header>\n"));
      i = next - 1;
    }
    close();
    state.tokens = out;
  });
}
