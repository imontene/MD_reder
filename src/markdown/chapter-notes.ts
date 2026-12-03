import type { MarkdownIt, RendererRule, Token } from "markdown-it";
import { escapeHtml } from "../html.js";
import { DEFAULT_LANG, strings } from "../i18n.js";
import { tokenLine, type Chapter, type RenderEnv } from "./env.js";

/** A note owned by a chapter: the chapter (its index in `env.chapterList`) and its number there. */
interface ChapterNote {
  chapter: number;
  number: number;
}

/** What a footnote token carries once its note belongs to a chapter. */
interface NoteMeta {
  /** The note's anchor without the "nota-"/"ref-" prefix: "1-3" (chapter 1, note 3). */
  key: string;
  number: number;
}

/** Chapter part of the note anchors: the chapter's number, or its heading's id. */
const chapterKey = (chapter: Chapter): string =>
  chapter.number !== undefined ? String(chapter.number) : chapter.headingId;

const noteId = (note: NoteMeta) => `nota-${note.key}`;

/** Anchor of a note's call; a note called more than once gets "ref-1-3.1", "ref-1-3.2"… */
const refId = (note: NoteMeta, subId: number) => `ref-${note.key}${subId > 0 ? `.${subId}` : ""}`;

const noteMeta = (token: Token): NoteMeta | undefined =>
  (token.meta as { note?: NoteMeta } | null)?.note;

/** Each footnote_ref among the inline tokens, with the chapter it is in (-1: outside chapters). */
function* references(tokens: Token[], end: number): Generator<[Token, number, Token]> {
  let chapter = -1;
  for (let i = 0; i < end; i++) {
    const token = tokens[i]!;
    const meta = token.meta as { chapterOpen?: number; chapterClose?: number } | null;
    if (meta?.chapterOpen !== undefined) chapter = meta.chapterOpen;
    else if (meta?.chapterClose !== undefined) chapter = -1;
    if (token.type !== "inline") continue;
    for (const child of token.children ?? []) {
      if (child.type === "footnote_ref") yield [child, chapter, token];
    }
  }
}

/**
 * Notes at the end of each chapter. markdown-it-footnote gathers every note at the end of the
 * document; with `env.chapters` (the popular_science theme) this splits them up:
 *
 * - a note belongs to the chapter of its first call, and is numbered from 1 in each chapter, in
 *   the order of the first calls;
 * - each chapter with notes ends with `<section class="notes">`, titled "Notas del capítulo N"
 *   (or "Notas: Título" in an unnumbered chapter);
 * - anchors are `nota-N-k` and `ref-N-k`, linked both ways.
 *
 * A note called from another chapter links to its own chapter's list, with a warning. A note
 * first called outside any chapter (before the first `# Título`) stays at the end of the
 * document, as without chapters. A note defined but never called gets a warning.
 */
export function chapterNotes(md: MarkdownIt): void {
  md.core.ruler.after("chapters", "chapter_notes", (state) => {
    const env = state.env as RenderEnv & { footnotes?: { refs?: Record<string, number> } };
    if (!env.chapters) return;

    for (const [label, id] of Object.entries(env.footnotes?.refs ?? {})) {
      if (id === -1) {
        env.diagnostics.push({
          severity: "warning",
          message: `the note [^${label.slice(1)}] is defined but never called`,
        });
      }
    }

    const tokens = state.tokens;
    const blockStart = tokens.findIndex((token) => token.type === "footnote_block_open");
    if (blockStart === -1) return;
    const blockEnd = tokens.findIndex(
      (token, i) => i > blockStart && token.type === "footnote_block_close",
    );

    // Owner of each note (by markdown-it-footnote's id): the chapter of its first call.
    const owners = new Map<number, ChapterNote | null>();
    const counts: number[] = [];
    for (const [ref, chapter] of references(tokens, blockStart)) {
      const id = (ref.meta as { id: number }).id;
      if (owners.has(id)) continue;
      if (chapter === -1) {
        owners.set(id, null);
        continue;
      }
      counts[chapter] = (counts[chapter] ?? 0) + 1;
      owners.set(id, { chapter, number: counts[chapter] });
    }
    const metaFor = (id: number): NoteMeta | undefined => {
      const owner = owners.get(id);
      if (!owner) return undefined;
      return {
        key: `${chapterKey(env.chapterList[owner.chapter]!)}-${owner.number}`,
        number: owner.number,
      };
    };

    // Calls in the text, and calls inside other notes.
    for (const [ref, chapter, inline] of references(tokens, blockEnd)) {
      const id = (ref.meta as { id: number }).id;
      const note = metaFor(id);
      if (!note) continue;
      ref.meta = { ...ref.meta, note };
      const owner = owners.get(id)!;
      if (chapter !== -1 && chapter !== owner.chapter) {
        const label = (ref.meta as { label?: string }).label;
        env.diagnostics.push({
          severity: "warning",
          message: `the note ${label ? `[^${label}]` : note.number} belongs to another chapter, where it was first called`,
          line: tokenLine(inline),
        });
      }
    }

    // Split the notes block into its notes, and hand each to its chapter.
    const byChapter = new Map<number, Token[][]>();
    const remaining: Token[][] = [];
    for (let i = blockStart + 1; i < blockEnd; i++) {
      if (tokens[i]!.type !== "footnote_open") continue;
      let end = i;
      while (tokens[end]!.type !== "footnote_close") end++;
      const segment = tokens.slice(i, end + 1);
      const id = (tokens[i]!.meta as { id: number }).id;
      const owner = owners.get(id);
      const note = metaFor(id);
      if (owner && note) {
        for (const token of segment) {
          if (token.type === "footnote_open" || token.type === "footnote_anchor") {
            token.meta = { ...token.meta, note };
          }
        }
        const list = byChapter.get(owner.chapter) ?? [];
        list[owner.number - 1] = segment;
        byChapter.set(owner.chapter, list);
      } else {
        remaining.push(segment);
      }
      i = end;
    }

    const blockOpen = tokens[blockStart]!;
    const blockClose = tokens[blockEnd]!;
    const rebuilt: Token[] = [];
    for (let i = 0; i < tokens.length; i++) {
      if (i === blockStart) {
        if (remaining.length > 0) rebuilt.push(blockOpen, ...remaining.flat(), blockClose);
        i = blockEnd;
        continue;
      }
      const token = tokens[i]!;
      const chapter = (token.meta as { chapterClose?: number } | null)?.chapterClose;
      const notes = chapter === undefined ? undefined : byChapter.get(chapter);
      if (notes) {
        const open = new state.Token("footnote_block_open", "", 1);
        open.meta = { chapter: env.chapterList[chapter!] };
        const close = new state.Token("footnote_block_close", "", -1);
        close.meta = { chapter: env.chapterList[chapter!] };
        rebuilt.push(open, ...notes.flat(), close);
      }
      rebuilt.push(token);
    }
    state.tokens = rebuilt;
  });

  const rules = md.renderer.rules;
  const original = {
    ref: rules.footnote_ref!,
    open: rules.footnote_open!,
    anchor: rules.footnote_anchor!,
    blockOpen: rules.footnote_block_open!,
    blockClose: rules.footnote_block_close!,
  };
  type Rule = RendererRule;
  const withNote =
    (fallback: Rule, render: (note: NoteMeta, token: Token, env: RenderEnv) => string): Rule =>
    (tokens, idx, options, env, self) => {
      const note = noteMeta(tokens[idx]!);
      return note
        ? render(note, tokens[idx]!, env as RenderEnv)
        : fallback(tokens, idx, options, env, self);
    };
  const subId = (token: Token) => (token.meta as { subId?: number }).subId ?? 0;

  rules.footnote_ref = withNote(
    original.ref,
    (note, token) =>
      `<sup class="note-ref"><a href="#${escapeHtml(noteId(note))}" id="${escapeHtml(refId(note, subId(token)))}">${note.number}</a></sup>`,
  );
  rules.footnote_open = withNote(
    original.open,
    (note) => `<li id="${escapeHtml(noteId(note))}" class="note">`,
  );
  rules.footnote_anchor = withNote(
    original.anchor,
    (note, token) =>
      ` <a href="#${escapeHtml(refId(note, subId(token)))}" class="note-backref">↩︎</a>`,
  );

  const chapterOf = (token: Token) => (token.meta as { chapter?: Chapter } | null)?.chapter;
  rules.footnote_block_open = (tokens, idx, options, env, self) => {
    const chapter = chapterOf(tokens[idx]!);
    if (!chapter) return original.blockOpen(tokens, idx, options, env, self);
    const text = strings((env as RenderEnv).lang ?? DEFAULT_LANG);
    const title =
      chapter.number !== undefined
        ? text.chapterNotes.replace("{n}", String(chapter.number))
        : `${text.notes}: ${chapter.title}`;
    return `<section class="notes">\n<p class="notes-title">${escapeHtml(title)}</p>\n<ol class="notes-list">\n`;
  };
  rules.footnote_block_close = (tokens, idx, options, env, self) =>
    chapterOf(tokens[idx]!)
      ? "</ol>\n</section>\n"
      : original.blockClose(tokens, idx, options, env, self);
}
