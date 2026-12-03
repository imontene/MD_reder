import type { MarkdownIt, StateCore, Token } from "markdown-it";
import { DEFAULT_LANG, strings, type AlertType } from "../i18n.js";
import type { RenderEnv } from "./env.js";

/** The kinds of alert: GitHub's five, and the side column's notes, terms and pull quotes. */
export type AlertKind = AlertType | "side" | "term" | "pull";

const SIDE_KINDS: ReadonlySet<AlertKind> = new Set(["side", "term", "pull"]);

/**
 * First line of an alert: `[!NOTE]`, optionally followed by a title (`[!NOTE] En pocas
 * palabras`). Matched against the paragraph's source, so an escaped `\[!NOTE]` stays text.
 */
const MARKER =
  /^\[!(note|tip|important|warning|caution|side|term|pull)\](?:[ \t]+(\S.*?))?[ \t]*$/i;

/** The `[!TYPE]` at the start of the first text token, with the spaces after it. */
const MARKER_PREFIX = /^\[![a-z]+\][ \t]*/i;

/** The closing token of the block opened at `open`. */
function closingIndex(tokens: Token[], open: number): number {
  const level = tokens[open]!.level;
  for (let i = open + 1; i < tokens.length; i++) {
    if (tokens[i]!.type === "blockquote_close" && tokens[i]!.level === level) return i;
  }
  return tokens.length - 1;
}

/** Classes of the alert box and of its title, by theme. */
function classes(kind: AlertKind, book: boolean): { box: string; title: string } {
  if (!book) {
    return { box: `markdown-alert markdown-alert-${kind}`, title: "markdown-alert-title" };
  }
  if (kind === "term") return { box: "side term", title: "side-term" };
  if (SIDE_KINDS.has(kind))
    return { box: `side${kind === "pull" ? " pull" : ""}`, title: "side-title" };
  return { box: `box box-${kind}`, title: "box-title" };
}

/** A paragraph holding `children` as its inline content: the alert's own title. */
function titleParagraph(
  state: StateCore,
  level: number,
  className: string,
  children: Token[],
  content: string,
): Token[] {
  const open = new state.Token("paragraph_open", "p", 1);
  open.attrSet("class", className);
  open.meta = { alertTitle: true };
  open.level = level;
  open.block = true;
  const inline = new state.Token("inline", "", 0);
  inline.children = children;
  inline.content = content;
  inline.level = level + 1;
  const close = new state.Token("paragraph_close", "p", -1);
  close.level = level;
  close.block = true;
  return [open, inline, close];
}

/**
 * Alerts: a blockquote whose first line is `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` or
 * `[!CAUTION]` (GitHub's alerts) becomes a styled callout with a title. Text after the marker on
 * the same line is the title (`> [!NOTE] En pocas palabras`, as in Obsidian); without it, the
 * title is the type's name in the document's language.
 *
 * `[!SIDE]`, `[!TERM]` and `[!PULL]` are notes, definitions and pull quotes for a side column.
 * They have no title unless one is written; `[!TERM] Término` names the term defined.
 *
 * With `env.chapters` (the popular_science theme) the callouts become `<aside class="box …">`
 * and the side column's kinds `<aside class="side …">`; elsewhere every kind is a blockquote
 * with the classes `markdown-alert markdown-alert-<kind>`.
 */
export function alerts(md: MarkdownIt): void {
  md.core.ruler.after("inline", "github_alerts", (state) => {
    const env = state.env as Partial<RenderEnv>;
    const book = env.chapters === true;
    const titles = strings(env.lang ?? DEFAULT_LANG).alerts;
    const tokens = state.tokens;

    for (let i = 0; i + 2 < tokens.length; i++) {
      const open = tokens[i]!;
      const inline = tokens[i + 2]!;
      if (open.type !== "blockquote_open" || tokens[i + 1]!.type !== "paragraph_open") continue;
      const match = MARKER.exec(inline.content.split("\n", 1)[0]!.trim());
      const first = inline.children?.[0];
      if (!match || first?.type !== "text" || !MARKER_PREFIX.test(first.content)) continue;

      const kind = match[1]!.toLowerCase() as AlertKind;
      const { box, title: titleClass } = classes(kind, book);
      open.attrJoin("class", box);
      open.meta = { ...open.meta, alert: kind };
      if (book) {
        open.tag = "aside";
        tokens[closingIndex(tokens, i)]!.tag = "aside";
      }

      // Split the first line (marker and title) from the rest of the paragraph.
      first.content = first.content.replace(MARKER_PREFIX, "");
      const children = inline.children!;
      const lineEnd = children.findIndex(
        (child) => child.type === "softbreak" || child.type === "hardbreak",
      );
      const titleTokens = (lineEnd === -1 ? children : children.slice(0, lineEnd)).filter(
        (child) => !(child.type === "text" && child.content === ""),
      );
      const last = titleTokens[titleTokens.length - 1];
      if (last?.type === "text") last.content = last.content.trimEnd();
      inline.children = lineEnd === -1 ? [] : children.slice(lineEnd + 1);
      inline.content = inline.content.replace(/^[^\n]*\n?/, "");
      if (inline.children.length === 0) tokens.splice(i + 1, 3);

      let title: Token[] = [];
      if (match[2] !== undefined && titleTokens.length > 0) {
        title = titleParagraph(state, open.level + 1, titleClass, titleTokens, match[2]);
      } else if (!SIDE_KINDS.has(kind)) {
        const html = new state.Token("html_block", "", 0);
        html.content = `<p class="${titleClass}">${titles[kind as AlertType]}</p>\n`;
        title = [html];
      }
      tokens.splice(i + 1, 0, ...title);
    }
  });
}
