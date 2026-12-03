/**
 * `mdrender icons`: which icon collections a document can use (render/mermaid-icons.ts) and
 * which icons they hold, as text to copy into a diagram, found by a word, or as a visual
 * catalogue (HTML or PDF) with every icon drawn next to what to write.
 */

import path from "node:path";
import { BrowserPool } from "./convert.js";
import { MdRenderError } from "./errors.js";
import { ExitCode } from "./exit-codes.js";
import { fontFaceCss } from "./render/fonts.js";
import {
  DEFAULT_ICON_STROKE,
  ICON_FOLDER,
  iconCollections,
  iconOf,
  withStroke,
  type IconCollection,
} from "./render/mermaid-icons.js";
import type { Io } from "./run.js";
import { writeFileAtomic } from "./write.js";

export interface IconsOptions {
  /** Only this collection (its name, the prefix written before the colon). */
  collection?: string;
  /** Icons whose name holds this text. */
  search?: string;
  /** Write a visual catalogue here (.html or .pdf). */
  catalog?: string;
  /** Folder whose `iconos/` adds the user's own collections (default: the current one). */
  dir?: string;
  /** Line width of the catalogue's icons, on a 24-unit grid (default: DEFAULT_ICON_STROKE). */
  iconStroke?: number;
  /** Browser for a PDF catalogue. */
  browser?: string;
}

/** What one collection is: its name, size, licence and where it comes from. */
interface Listing {
  prefix: string;
  name: string;
  icons: number;
  license: string;
  origin: string;
}

const listing = (c: IconCollection, own: boolean): Listing => ({
  prefix: c.prefix,
  name: c.info?.name ?? c.prefix,
  icons: Object.keys(c.icons).length,
  license: c.info?.license?.title ?? c.info?.license?.spdx ?? "—",
  origin: own ? `${ICON_FOLDER}/` : "built in",
});

/** A collection's icon names in groups: its categories in order, then those in none. */
export function iconGroups(c: IconCollection): { title?: string; names: string[] }[] {
  const groups: { title?: string; names: string[] }[] = [];
  const placed = new Set<string>();
  for (const [title, names] of Object.entries(c.categories ?? {})) {
    const known = names.filter((n) => Object.hasOwn(c.icons, n));
    if (!known.length) continue;
    groups.push({ title, names: known });
    for (const n of known) placed.add(n);
  }
  const rest = Object.keys(c.icons)
    .filter((n) => !placed.has(n))
    .sort();
  if (rest.length) groups.push({ title: groups.length ? "Other" : undefined, names: rest });
  return groups;
}

/**
 * Every `collection:name` whose name (or alias) has each word of the text at the start of one
 * of its parts: "red" finds `red-densa` and `redo`, not `credit-card`.
 */
export function searchIcons(collections: Iterable<IconCollection>, text: string): string[] {
  const words = text
    .toLowerCase()
    .split(/[\s:]+/)
    .filter(Boolean);
  const holds = (name: string, w: string) =>
    name.startsWith(w) || name.split("-").some((part) => part.startsWith(w));
  const found: string[] = [];
  for (const c of collections) {
    const names = [...Object.keys(c.icons), ...Object.keys(c.aliases ?? {})];
    for (const name of names.sort())
      if (words.every((w) => holds(name, w))) found.push(`${c.prefix}:${name}`);
  }
  return found;
}

/** Plain text table of the collections. */
function formatTable(rows: Listing[]): string {
  const head = ["collection", "icons", "license", "from", "name"];
  const cells = rows.map((r) => [r.prefix, String(r.icons), r.license, r.origin, r.name]);
  const widths = head.map((h, i) => Math.max(h.length, ...cells.map((c) => c[i]!.length)));
  const line = (c: string[]) =>
    c
      .map((v, i) => (i === 1 ? v.padStart(widths[i]!) : v.padEnd(widths[i]!)))
      .join("  ")
      .trimEnd();
  return [line(head), ...cells.map(line)].join("\n");
}

const escape = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** An icon's drawing as markup for the catalogue, without anything that could run. */
function iconSvg(c: IconCollection, name: string, size: number, stroke: number): string {
  const icon = iconOf(c, name)!;
  const [w, h] = [icon.width ?? 16, icon.height ?? 16];
  const body = withStroke(icon.body, stroke)
    .replace(/<(script|foreignObject)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${icon.left ?? 0} ${icon.top ?? 0} ${w} ${h}"` +
    ` width="${((size * w) / h).toFixed(1)}" height="${size}" aria-hidden="true">${body}</svg>`
  );
}

/**
 * The catalogue: for each collection, its icons drawn, by category, each with the text that
 * puts it in a diagram. In the HTML, a box filters them by name.
 */
export function catalogHtml(
  collections: Listing[],
  sets: Map<string, IconCollection>,
  stroke = DEFAULT_ICON_STROKE,
): string {
  const sections = collections.map((l) => {
    const c = sets.get(l.prefix)!;
    const groups = iconGroups(c)
      .map(
        (g) =>
          (g.title ? `<h3>${escape(g.title)}</h3>` : "") +
          `<ul>${g.names
            .map(
              (n) =>
                `<li data-name="${escape(`${c.prefix}:${n}`)}">${iconSvg(c, n, 28, stroke)}` +
                `<code>${escape(c.prefix)}:<b>${escape(n)}</b></code></li>`,
            )
            .join("")}</ul>`,
      )
      .join("\n");
    return (
      `<section><h2>${escape(l.name)} <code>${escape(l.prefix)}</code></h2>` +
      `<p class="meta">${l.icons} icons · ${escape(l.license)} · ${escape(l.origin)}</p>\n${groups}</section>`
    );
  });
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>Icon catalogue — mdrender</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
${fontFaceCss("manrope")}
:root { --ink: #1a1f2e; --muted: #5b6475; --line: #e3e7ef; --bg: #ffffff; --tile: #f7f9fc; }
@media (prefers-color-scheme: dark) {
  :root { --ink: #e8ecf4; --muted: #a3acbd; --line: #2b3242; --bg: #0d1117; --tile: #161b26; }
}
* { box-sizing: border-box; }
body { margin: 0 auto; max-width: 1100px; padding: 24px 16px 48px; font: 14px/1.45 Manrope, sans-serif;
  color: var(--ink); background: var(--bg); }
h1 { font-size: 26px; margin: 0 0 4px; }
h2 { font-size: 20px; margin: 32px 0 2px; }
h2 code { font-size: 15px; color: var(--muted); font-weight: 500; }
h3 { font-size: 14px; margin: 18px 0 8px; color: var(--muted); }
p { margin: 0 0 8px; color: var(--muted); }
code { font-family: "JetBrains Mono", monospace; font-size: 11.5px; }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); }
li { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border: 1px solid var(--line);
  border-radius: 6px; background: var(--tile); break-inside: avoid; min-width: 0; }
li svg { flex: none; color: var(--ink); }
li code { overflow-wrap: anywhere; color: var(--muted); }
li code b { color: var(--ink); font-weight: 700; }
#filter { width: 100%; max-width: 360px; margin: 12px 0 0; padding: 8px 10px; font: inherit;
  color: inherit; background: var(--tile); border: 1px solid var(--line); border-radius: 6px; }
[hidden] { display: none !important; }
@media print { #filter { display: none; } body { padding: 0; max-width: none; }
  section { break-before: page; } section:first-of-type { break-before: auto; } }
</style></head><body>
<h1>Icon catalogue</h1>
<p>Write the text under an icon before a box's text in a Mermaid flowchart and convert with
<code>--icons</code>, e.g.
<code>A["${escape(collections[0] ? `${collections[0].prefix}:${iconGroups(sets.get(collections[0].prefix)!)[0]?.names[0] ?? "name"}` : "collection:name")} Text"]</code>.</p>
<input id="filter" type="search" placeholder="Filter by name…" aria-label="Filter icons by name">
${sections.join("\n")}
<script>
const box = document.getElementById("filter");
box.addEventListener("input", () => {
  const words = box.value.toLowerCase().split(/[\\s:]+/).filter(Boolean);
  // As --search: each word starts the name or one of its parts ("red" finds redo, not credit-card).
  const holds = (name, w) => name.split("-").some((part) => part.startsWith(w));
  for (const li of document.querySelectorAll("li[data-name]")) {
    const name = li.dataset.name.slice(li.dataset.name.indexOf(":") + 1);
    li.hidden = !words.every((w) => holds(name, w));
  }
  for (const ul of document.querySelectorAll("ul")) {
    const shown = ul.querySelector("li:not([hidden])");
    ul.hidden = !shown;
    const h = ul.previousElementSibling;
    if (h && h.tagName === "H3") h.hidden = !shown;
  }
  for (const section of document.querySelectorAll("section"))
    section.hidden = !section.querySelector("li:not([hidden])");
});
</script>
</body></html>
`;
}

/** Runs `mdrender icons`; returns the exit code. */
export async function runIcons(options: IconsOptions, io: Io): Promise<number> {
  const dir = path.resolve(options.dir ?? ".");
  const { collections, own, warnings } = iconCollections(dir);
  for (const w of warnings) io.err(`warning: ${w}\n`);
  let chosen = [...collections.values()];
  if (options.collection !== undefined) {
    const c = collections.get(options.collection);
    if (!c)
      throw new MdRenderError(
        `no icon collection "${options.collection}"; there are: ${[...collections.keys()].join(", ")}`,
        ExitCode.Usage,
      );
    chosen = [c];
  }
  const rows = chosen.map((c) => listing(c, own.has(c.prefix)));

  if (options.catalog !== undefined) {
    const out = path.resolve(options.catalog);
    const ext = path.extname(out).toLowerCase();
    if (ext !== ".html" && ext !== ".pdf")
      throw new MdRenderError(
        `the catalogue must be a .html or .pdf file: ${options.catalog}`,
        ExitCode.Usage,
      );
    const html = catalogHtml(rows, collections, options.iconStroke);
    if (ext === ".html") await writeFileAtomic(out, html);
    else {
      const pool = new BrowserPool(options.browser);
      try {
        const session = await pool.get();
        const { pdf } = await session.printPdf(html, {
          format: "A4",
          margin: { top: "14mm", right: "14mm", bottom: "14mm", left: "14mm" },
        });
        await writeFileAtomic(out, pdf);
      } finally {
        await pool.close();
      }
    }
    io.out(`${out}\n`);
    return ExitCode.Ok;
  }

  if (options.search !== undefined) {
    const found = searchIcons(chosen, options.search);
    if (!found.length) {
      io.err(`no icon name holds "${options.search}"\n`);
      return ExitCode.Usage;
    }
    io.out(found.join("\n") + "\n");
    return ExitCode.Ok;
  }

  if (options.collection !== undefined) {
    const c = chosen[0]!;
    const r = rows[0]!;
    const aliases = Object.keys(c.aliases ?? {}).length;
    const lines = [`${r.name} (${c.prefix}): ${r.icons} icons, ${r.license}, ${r.origin}`];
    for (const g of iconGroups(c)) {
      lines.push("");
      if (g.title) lines.push(`${g.title}:`);
      for (const n of g.names) lines.push(`  ${c.prefix}:${n}`);
    }
    if (aliases) lines.push("", `${aliases} other names (aliases) also work; --search finds them.`);
    io.out(lines.join("\n") + "\n");
    return ExitCode.Ok;
  }

  io.out(
    [
      formatTable(rows),
      "",
      `Write collection:name before a box's text in a flowchart, e.g. A["lucide:database Data"],`,
      "and convert with --icons (or icons: true in the front matter or mdrender.config.json).",
      "  mdrender icons <collection>       list its icons",
      "  mdrender icons --search <text>    find icons by name",
      "  mdrender icons --catalog <file>   draw them all (.html or .pdf)",
      `Your own collections: Iconify JSON files in ${ICON_FOLDER}/ next to the document.`,
    ].join("\n") + "\n",
  );
  return ExitCode.Ok;
}
