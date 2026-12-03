/**
 * Icons before the text of a flowchart box: `lucide:database Datos` draws the icon `database` of
 * the collection `lucide` at the height of the text, in the text's colour and in vector form.
 *
 * Mermaid 12 draws an icon inside a label only in Font Awesome's form (`fa:fa-name`, `fak:…`),
 * from a registered icon pack of that name. So each `collection:name` that names an icon of a
 * known collection is rewritten as `fak:fa-collection--name`, and the icons used go to Mermaid
 * in one pack named `fak`, with no network. Anything else that looks alike (`10:30`,
 * `http://…`, a word before a colon that names no collection) stays as written.
 *
 * Collections are Iconify JSON files (`{ prefix, icons, aliases?, width?, height? }`); a
 * collection's name is its `prefix`. Three ship with mdrender (assets.ts, SHIPPED_ICONS): Lucide,
 * and the author's `imma-chess` and `imma-ia`. The `.json` files in the folder `iconos/` next to
 * the document add the document's own, and one with the prefix of a shipped collection
 * replaces it.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { SHIPPED_ICONS, assetPath, readTextAsset, shippedIconInfo } from "../assets.js";
import { parseDirectives } from "./mermaid-compose/directives.js";

/** An icon of an Iconify collection. */
interface IconData {
  body: string;
  width?: number;
  height?: number;
  left?: number;
  top?: number;
}

/** An Iconify JSON collection. */
export interface IconCollection {
  prefix: string;
  icons: Record<string, IconData>;
  aliases?: Record<string, { parent: string } & Partial<IconData>>;
  width?: number;
  height?: number;
  /** Name, author and licence, as Iconify writes them. */
  info?: { name?: string; author?: { name?: string }; license?: { title?: string; spdx?: string } };
  /** Groups of icon names, by title. */
  categories?: Record<string, string[]>;
}

/** The pack Mermaid receives: Iconify JSON under the prefix `fak`. */
export interface IconPack {
  prefix: "fak";
  icons: Record<string, IconData>;
  width: number;
  height: number;
}

/** The document's own collections: the `.json` files of this folder, next to it. */
export const ICON_FOLDER = "iconos";

/**
 * Runs in Mermaid's page (as source text), on a pack before it is registered: gives each drawing
 * element of each icon its own colours and line as inline styles that win over the diagram's
 * (Mermaid fills every path of a label's icon, as Font Awesome's are solid, and paints a node's
 * circles and paths with the node's colours). They are worked out from the attributes the icon
 * carries, on the element or on a group around it; with none, the fill is the text's colour.
 */
export const ICON_STYLES = `(pack) => {
  const PROPS = ["fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin",
    "stroke-miterlimit", "stroke-dasharray", "fill-rule", "opacity", "fill-opacity", "stroke-opacity"];
  const DEFAULTS = { fill: "currentColor", stroke: "none", "stroke-width": "1" };
  const SHAPES = "path, circle, ellipse, rect, line, polyline, polygon";
  const NS = "http://www.w3.org/2000/svg";
  const icons = {};
  for (const [name, icon] of Object.entries(pack.icons)) {
    const doc = new DOMParser().parseFromString('<svg xmlns="' + NS + '">' + icon.body + "</svg>", "image/svg+xml");
    const root = doc.documentElement;
    if (doc.querySelector("parsererror")) { icons[name] = icon; continue; }
    for (const el of root.querySelectorAll(SHAPES)) {
      const style = [];
      for (const prop of PROPS) {
        let value;
        for (let at = el; at && at !== root && value === undefined; at = at.parentElement)
          if (at.hasAttribute(prop)) value = at.getAttribute(prop);
        value ??= DEFAULTS[prop];
        if (value !== undefined) style.push(prop + ": " + value + " !important");
      }
      style.push("filter: none !important");
      el.setAttribute("style", style.join("; "));
    }
    const s = new XMLSerializer();
    icons[name] = { ...icon, body: [...root.childNodes].map((n) => s.serializeToString(n)).join("") };
  }
  return { ...pack, icons };
}`;

/** Lucide's line width on its 24-unit grid: `iconStroke` is measured against it. */
const LUCIDE_STROKE = 2;

/** The icons' line width by default, on that grid: a little lighter than Lucide's 2. */
export const DEFAULT_ICON_STROKE = 1.5;

/**
 * An icon's drawing with each line width it writes (attribute or style) scaled by
 * `stroke / 2`: with 1.5, Lucide's 2 becomes 1.5 on any grid, and a finer line stays finer.
 */
export function withStroke(body: string, stroke: number): string {
  const k = stroke / LUCIDE_STROKE;
  if (k === 1) return body;
  const scale = (v: string) => String(Number((Number(v) * k).toFixed(3)));
  return body
    .replace(
      /(\sstroke-width\s*=\s*)(["'])(\d*\.?\d+)/g,
      (_, at: string, q: string, v: string) => at + q + scale(v),
    )
    .replace(/(stroke-width\s*:\s*)(\d*\.?\d+)/g, (_, at: string, v: string) => at + scale(v));
}

/** Size of the icons in boxes by default: about two lines of text, above the text. */
export const DEFAULT_ICON_SIZE = 2;

/** The class an icon drawn about two lines tall carries inside its drawing. */
const LARGE = "mdr-icon-2";

/**
 * An icon sits on the text's baseline, a little apart from the words after it. A large one
 * (marked LARGE), in a box only, is about two lines of text tall and sits above the text,
 * centred; Mermaid measures the label with this, so the box grows to hold it.
 */
export const ICON_CSS =
  " .label-icon { vertical-align: -0.15em; margin-right: 0.3em; }" +
  ` .node .nodeLabel p:has(> .label-icon .${LARGE}),` +
  ` .node .nodeLabel:has(> .label-icon .${LARGE}) {` +
  " display: flex; flex-direction: column; align-items: center; gap: 0.2em; }" +
  ` .node .label-icon:has(.${LARGE}) {` +
  " height: 2.4em !important; width: auto; margin: 0; flex: none; order: -1; }";

let shipped: IconCollection[] | undefined;

/** True when the value has the shape of an Iconify collection. */
function isCollection(value: unknown): value is IconCollection {
  const c = value as IconCollection;
  return (
    !!c &&
    typeof c.prefix === "string" &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(c.prefix) &&
    !!c.icons &&
    typeof c.icons === "object" &&
    Object.values(c.icons).every((i) => typeof i?.body === "string")
  );
}

/**
 * The collections a document can use, by name: the shipped ones and those in `iconos/` next to
 * it (`baseDir`), with a warning for each file there that is not an Iconify collection.
 */
export function iconCollections(baseDir?: string): {
  collections: Map<string, IconCollection>;
  /** Names of the collections that come from `iconos/` next to the document. */
  own: Set<string>;
  warnings: string[];
} {
  shipped ??= SHIPPED_ICONS.map((key) => {
    const c = JSON.parse(readTextAsset(key)) as IconCollection;
    // An @iconify-json package keeps its name and licence in info.json, next to the icons.
    const info = shippedIconInfo(key);
    if (info && !c.info) c.info = JSON.parse(readTextAsset(info)) as IconCollection["info"];
    return c;
  });
  const collections = new Map(shipped.map((c) => [c.prefix, c]));
  const warnings: string[] = [];
  // mdrender's own iconos/ (in its source folder) holds shipped collections, not a document's.
  const folder = baseDir && path.resolve(baseDir, ICON_FOLDER);
  const dir =
    folder && folder !== path.dirname(path.resolve(assetPath(SHIPPED_ICONS.at(-1)!)))
      ? folder
      : undefined;
  const own = new Set<string>();
  if (!dir || !existsSync(dir) || !statSync(dir).isDirectory())
    return { collections, own, warnings };
  for (const file of readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith(".json"))
    .sort()) {
    const where = path.join(ICON_FOLDER, file);
    let value: unknown;
    try {
      value = JSON.parse(readFileSync(path.join(dir, file), "utf8"));
    } catch (error) {
      warnings.push(
        `${where}: not valid JSON (${(error as Error).message}); its icons are not used`,
      );
      continue;
    }
    if (!isCollection(value)) {
      warnings.push(
        `${where}: not an Iconify icon collection (it needs a "prefix" in lowercase and ` +
          `"icons", each with a "body"); its icons are not used`,
      );
      continue;
    }
    if (own.has(value.prefix)) {
      warnings.push(
        `${where}: another file in ${ICON_FOLDER}/ already has the prefix "${value.prefix}"; this one is not used`,
      );
      continue;
    }
    own.add(value.prefix);
    collections.set(value.prefix, value);
  }
  return { collections, own, warnings };
}

/** An icon of a collection, with its own size; an alias is followed to its parent. */
export function iconOf(c: IconCollection, name: string, depth = 0): IconData | undefined {
  const size = { width: c.width ?? 16, height: c.height ?? 16 };
  const own = Object.hasOwn(c.icons, name) ? c.icons[name] : undefined;
  if (own) return { ...size, ...own };
  const alias = c.aliases && Object.hasOwn(c.aliases, name) ? c.aliases[name] : undefined;
  if (!alias || depth > 8) return undefined;
  const parent = iconOf(c, alias.parent, depth + 1);
  return parent && { ...parent, ...alias, body: parent.body };
}

/** `collection:name`, not inside a word, a time, a path or an address. */
const ICON = /(?<![\w:/.@-])([a-z][a-z0-9]*(?:-[a-z0-9]+)*):([a-z0-9]+(?:-[a-z0-9]+)*)(?![\w:/-])/g;

/** How the icons of a document are drawn. */
export interface IconOptions {
  /** Draw them; when false, each icon of a known collection is taken out of the text. */
  draw?: boolean;
  /** Line width on a 24-unit grid (default DEFAULT_ICON_STROKE). */
  stroke?: number;
  /** In boxes, 1 or 2 lines of text tall (default DEFAULT_ICON_SIZE); `%% @icon-size` wins. */
  size?: 1 | 2;
}

/**
 * The diagrams' sources with each `collection:name` of a known collection rewritten for
 * Mermaid; the pack with the icons they use, their lines at `stroke` (undefined when they use
 * none); and, per source, the names of a known collection that name no icon in it. With
 * `draw: false` the icons are taken out (with the space after them) and nothing is packed.
 */
export function withIcons(
  sources: string[],
  collections: Map<string, IconCollection>,
  { draw = true, stroke = DEFAULT_ICON_STROKE, size = DEFAULT_ICON_SIZE }: IconOptions = {},
): { sources: string[]; pack?: IconPack; missing: string[][] } {
  const icons: Record<string, IconData> = {};
  const missing: string[][] = sources.map(() => []);
  if (!draw) {
    const out = sources.map((source) =>
      source.replace(
        new RegExp(ICON.source + "[ \\t]?", "g"),
        (whole, prefix: string, name: string) => {
          const c = collections.get(prefix);
          return c && iconOf(c, name) ? "" : whole;
        },
      ),
    );
    return { sources: out, missing };
  }
  const out = sources.map((source, i) => {
    const large = (parseDirectives(source).iconSize ?? size) === 2;
    return source.replace(ICON, (whole, prefix: string, name: string) => {
      const c = collections.get(prefix);
      if (!c) return whole;
      const icon = iconOf(c, name);
      if (!icon) {
        missing[i]!.push(whole);
        return whole;
      }
      // A name has no double hyphen, so `--2` cannot clash with an icon's own.
      const key = `${prefix}--${name}${large ? "--2" : ""}`;
      const body = withStroke(icon.body, stroke);
      icons[key] = { ...icon, body: large ? `<g class="${LARGE}">${body}</g>` : body };
      return `fak:fa-${key}`;
    });
  });
  return Object.keys(icons).length
    ? { sources: out, pack: { prefix: "fak", icons, width: 24, height: 24 }, missing }
    : { sources, missing };
}
