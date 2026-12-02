/**
 * Icons before the text of a flowchart box (prototype): `lucide:database Datos` draws the icon
 * `database` of the collection `lucide`, at the size of the text, in vector form.
 *
 * Mermaid 12 draws an icon inside a label only for Font Awesome's form (`fa:fa-name`, `fak:…`),
 * from a registered icon pack of that name. So each `collection:name` that names an icon of a
 * loaded collection is rewritten as `fak:fa-collection--name`, and the icons used go to Mermaid
 * in one pack named `fak`. Anything else that looks alike (`10:30`, `http://…`, a collection or
 * icon that is not loaded) stays as written.
 *
 * Collections are Iconify JSON files (`{ prefix, icons, aliases?, width?, height? }`), read from
 * the folders in MDRENDER_ICONS (separated as PATH is); the collection's name is its `prefix`.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { delimiter, join } from "node:path";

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
}

/** The pack Mermaid receives: Iconify JSON under the prefix `fak`. */
export interface IconPack {
  prefix: "fak";
  icons: Record<string, IconData>;
  width: number;
  height: number;
}

/** The collections in the folders of MDRENDER_ICONS, by name; read once per list of folders. */
const loaded = new Map<string, Map<string, IconCollection>>();
export function iconCollections(
  dirs = (process.env.MDRENDER_ICONS ?? "").split(delimiter).filter(Boolean),
): Map<string, IconCollection> {
  const key = dirs.join(delimiter);
  const known = loaded.get(key);
  if (known) return known;
  const found = new Map<string, IconCollection>();
  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    for (const file of readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .sort()) {
      const c = JSON.parse(readFileSync(join(dir, file), "utf8")) as IconCollection;
      if (typeof c.prefix === "string" && c.icons && !found.has(c.prefix)) found.set(c.prefix, c);
    }
  }
  loaded.set(key, found);
  return found;
}

/** An icon sits on the text's baseline, a little apart from the words after it. */
export const ICON_CSS = " .label-icon { vertical-align: -0.15em; margin-right: 0.3em; }";

/** An icon of a collection, with its own size; an alias is followed to its parent. */
function iconOf(c: IconCollection, name: string, depth = 0): IconData | undefined {
  const own = c.icons[name];
  const size = { width: c.width ?? 16, height: c.height ?? 16 };
  if (own) return { ...size, ...own };
  const alias = c.aliases?.[name];
  if (!alias || depth > 8) return undefined;
  const parent = iconOf(c, alias.parent, depth + 1);
  return parent && { ...parent, ...alias, body: parent.body };
}

const ICON = /(?<![\w:/.@-])([a-z][a-z0-9]*(?:-[a-z0-9]+)*):([a-z0-9]+(?:-[a-z0-9]+)*)(?![\w:/-])/g;

/**
 * The diagrams' sources with each `collection:name` of a loaded collection rewritten for
 * Mermaid, and the pack with the icons they use (undefined when they use none).
 */
export function withIcons(
  sources: string[],
  collections = iconCollections(),
): { sources: string[]; pack?: IconPack } {
  if (!collections.size) return { sources };
  const icons: Record<string, IconData> = {};
  const out = sources.map((source) =>
    source.replace(ICON, (whole, prefix: string, name: string) => {
      const c = collections.get(prefix);
      const icon = c && iconOf(c, name);
      if (!icon) return whole;
      const key = `${prefix}--${name}`;
      icons[key] = icon;
      return `fak:fa-${key}`;
    }),
  );
  return Object.keys(icons).length
    ? { sources: out, pack: { prefix: "fak", icons, width: 24, height: 24 } }
    : { sources };
}
