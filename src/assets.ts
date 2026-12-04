import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sea from "node:sea";

/**
 * Runtime files (fonts, stylesheets, Mermaid) addressed by a key such as
 * "katex/dist/katex.min.css" (a file inside an npm package) or "mdrender/assets/theme.css"
 * (a file of this project).
 *
 * From npm they are read from node_modules; inside the standalone executable they are embedded
 * as Node SEA assets under the same keys (see scripts/build-sea.mjs and `assetManifest`).
 */

const SELF = "mdrender";

/** Folder holding package.json: the project root, both from src/ (dev) and dist/ (build). */
const projectRoot = () => path.resolve(fileURLToPath(new URL(".", import.meta.url)), "..");

const packageRoots = new Map<string, string>();

/** Root folder of an installed package, even when its "exports" hide package.json. */
function packageRoot(name: string): string {
  let root = packageRoots.get(name);
  if (root) return root;
  const require = createRequire(import.meta.url);
  let dir: string;
  try {
    dir = path.dirname(require.resolve(`${name}/package.json`));
  } catch {
    dir = path.dirname(require.resolve(name));
    while (!existsSync(path.join(dir, "package.json"))) dir = path.dirname(dir);
  }
  root = dir;
  packageRoots.set(name, root);
  return root;
}

function splitKey(key: string): [string, string] {
  const parts = key.split("/");
  const scoped = key.startsWith("@");
  const name = parts.slice(0, scoped ? 2 : 1).join("/");
  return [name, parts.slice(scoped ? 2 : 1).join("/")];
}

/** Absolute path of an asset when running from node_modules (not inside the executable). */
export function assetPath(key: string): string {
  const [name, rest] = splitKey(key);
  const root = name === SELF ? projectRoot() : packageRoot(name);
  // Project assets live in src/assets (dev) or dist/assets (build), next to this module.
  if (name === SELF && rest.startsWith("assets/")) {
    return path.join(fileURLToPath(new URL(".", import.meta.url)), rest);
  }
  return path.join(root, rest);
}

const isSea = (): boolean => {
  try {
    return sea.isSea();
  } catch {
    return false;
  }
};

export function readAsset(key: string): Buffer {
  if (isSea()) return Buffer.from(sea.getRawAsset(key) as ArrayBuffer);
  return readFileSync(assetPath(key));
}

export const readTextAsset = (key: string): string => readAsset(key).toString("utf8");

/** Same-package key for a path relative to another asset (e.g. a font next to its CSS). */
export function relativeAsset(fromKey: string, relative: string): string {
  return path.posix.normalize(path.posix.join(path.posix.dirname(fromKey), relative));
}

/** Inter 4.1.1 without its private-use code points (scripts/fonts/inter.py). */
export const INTER_DIR = "mdrender/assets/fonts/inter";
/** Inter faces in use: regular, semibold and bold, each with its italic. */
export const INTER_FACES = [
  { weight: 400, style: "normal", file: "Inter-Regular.woff2" },
  { weight: 400, style: "italic", file: "Inter-Italic.woff2" },
  { weight: 600, style: "normal", file: "Inter-SemiBold.woff2" },
  { weight: 600, style: "italic", file: "Inter-SemiBoldItalic.woff2" },
  { weight: 700, style: "normal", file: "Inter-Bold.woff2" },
  { weight: 700, style: "italic", file: "Inter-BoldItalic.woff2" },
] as const;
/** Extra Inter weights of the magazine themes: light standfirsts and extra-bold titles. */
export const INTER_MAGAZINE_FACES = [
  { weight: 300, style: "normal", file: "Inter-Light.woff2" },
  { weight: 800, style: "normal", file: "Inter-ExtraBold.woff2" },
] as const;
/** Newsreader, the serif of the magazine themes: drop caps, pull quotes and the standfirst. */
export const NEWSREADER_STYLESHEETS = [
  "@fontsource/newsreader/400.css",
  "@fontsource/newsreader/400-italic.css",
  "@fontsource/newsreader/600.css",
];
/** Fraunces SemiBold: the key ideas (`> [!NOTE]`) of the magazine themes. */
/**
 * Computer Modern Unicode (package computer-modern, SIL OFL), the text and code of the preprint
 * theme. Its "500" files are the regular weight.
 */
export const CMU_DIR = "computer-modern/fonts";
export const CMU_FACES = [
  { family: "CMU Serif", weight: 400, style: "normal", file: "cmu-serif-500-roman.woff2" },
  { family: "CMU Serif", weight: 400, style: "italic", file: "cmu-serif-500-italic.woff2" },
  { family: "CMU Serif", weight: 700, style: "normal", file: "cmu-serif-700-roman.woff2" },
  { family: "CMU Serif", weight: 700, style: "italic", file: "cmu-serif-700-italic.woff2" },
  {
    family: "CMU Typewriter",
    weight: 400,
    style: "normal",
    file: "cmu-typewriter-text-500-roman.woff2",
  },
  {
    family: "CMU Typewriter",
    weight: 400,
    style: "italic",
    file: "cmu-typewriter-text-500-italic.woff2",
  },
] as const;
/** Source Serif 4, the text of the open_access theme: regular, italic, semibold and bold. */
export const SOURCE_SERIF_STYLESHEETS = [
  "@fontsource/source-serif-4/400.css",
  "@fontsource/source-serif-4/400-italic.css",
  "@fontsource/source-serif-4/600.css",
  "@fontsource/source-serif-4/700.css",
];
export const FRAUNCES_STYLESHEETS = ["@fontsource/fraunces/600.css"];
/** Manrope faces in use (Fontsource, split into unicode-range subsets); it has no italics. */
export const MANROPE_STYLESHEETS = [
  "@fontsource/manrope/400.css",
  "@fontsource/manrope/600.css",
  "@fontsource/manrope/700.css",
];
export const MONO_STYLESHEETS = [
  "@fontsource/jetbrains-mono/400.css",
  "@fontsource/jetbrains-mono/400-italic.css",
  "@fontsource/jetbrains-mono/700.css",
];
/** STIX Two Text, the serif text of the academic theme: regular and bold, each with its italic. */
export const SERIF_STYLESHEETS = [
  "@fontsource/stix-two-text/400.css",
  "@fontsource/stix-two-text/400-italic.css",
  "@fontsource/stix-two-text/700.css",
  "@fontsource/stix-two-text/700-italic.css",
];
/**
 * Literata, the text of the popular_science theme: static instances of the Google Fonts variable
 * font, built by scripts/fonts/literata.py (small caps and old-style figures included). Each
 * optical size is its own family: Text for the body, Small for notes, Display for titles.
 */
export const LITERATA_DIR = "mdrender/assets/fonts/literata";
export const LITERATA_FACES = [
  { family: "Literata Text", weight: 400, style: "normal", file: "literata-text-400.woff2" },
  { family: "Literata Text", weight: 400, style: "italic", file: "literata-text-400i.woff2" },
  { family: "Literata Text", weight: 600, style: "normal", file: "literata-text-600.woff2" },
  { family: "Literata Text", weight: 600, style: "italic", file: "literata-text-600i.woff2" },
  { family: "Literata Small", weight: 400, style: "normal", file: "literata-small-400.woff2" },
  { family: "Literata Small", weight: 400, style: "italic", file: "literata-small-400i.woff2" },
  { family: "Literata Display", weight: 600, style: "normal", file: "literata-display-600.woff2" },
  { family: "Literata Display", weight: 400, style: "italic", file: "literata-display-400i.woff2" },
] as const;
/** sRGB ICC profile (Compact-ICC-Profiles, CC0) declaring the RGB colour of print PDFs. */
export const SRGB_ICC = "mdrender/assets/icc/sRGB-v2-magic.icc";
export const KATEX_CSS = "katex/dist/katex.min.css";
export const MERMAID_JS = "mermaid/dist/mermaid.min.js";
/**
 * Icon collections that ship with mdrender (Iconify JSON; render/mermaid-icons.ts): Lucide (ISC)
 * and the author's own in iconos/ (Apache 2.0, iconos/LICENSE).
 */
/** The info.json (name, licence) of a shipped @iconify-json collection; undefined for others. */
export const shippedIconInfo = (key: string): string | undefined =>
  key.startsWith("@iconify-json/") ? key.replace(/icons\.json$/, "info.json") : undefined;
export const SHIPPED_ICONS = [
  "@iconify-json/lucide/icons.json",
  "mdrender/iconos/imma-chess.json",
  "mdrender/iconos/imma-ia.json",
];
export const THEMES = [
  "mdrender/assets/theme.css",
  "mdrender/assets/theme-dark.css",
  "mdrender/assets/theme-antigravity.css",
  "mdrender/assets/theme-antigravity-dark.css",
  "mdrender/assets/theme-academic-basic.css",
  "mdrender/assets/theme-tech-magazine.css",
  "mdrender/assets/theme-tech-magazine-dark.css",
  "mdrender/assets/theme-preprint.css",
  "mdrender/assets/theme-open-access.css",
  "mdrender/assets/theme-popular-science.css",
  "mdrender/assets/density-compact.css",
];
export const PACKAGE_JSON = "mdrender/package.json";
/** Cover pictures shipped with mdrender: tech_magazine/<magazine>/<file>. */
export const MAGAZINES_KEY = "mdrender/tech_magazine";

/**
 * Files of a folder of shipped assets (e.g. "mdrender/tech_magazine/AlphaZeroChess"), as asset
 * keys; empty when the folder does not exist. Inside the executable, from the embedded keys.
 */
export function listAssets(folderKey: string): string[] {
  const prefix = folderKey.replace(/\/$/, "") + "/";
  if (isSea()) {
    const keys = (sea as unknown as { getAssetKeys(): string[] }).getAssetKeys();
    return keys.filter((k) => k.startsWith(prefix) && !k.slice(prefix.length).includes("/")).sort();
  }
  const dir = assetPath(folderKey);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => prefix + entry.name)
    .sort();
}

/** Every shipped file under tech_magazine/, as asset keys. */
function magazineAssets(): string[] {
  const root = assetPath(MAGAZINES_KEY);
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => listAssets(`${MAGAZINES_KEY}/${entry.name}`));
}

/** Fonts referenced by a stylesheet as url(...woff2), as asset keys. */
export function woff2References(cssKey: string, css: string): string[] {
  return [...css.matchAll(/url\((['"]?)([^)'"]+\.woff2)\1\)/g)].map((m) =>
    relativeAsset(cssKey, m[2]!),
  );
}

/**
 * Every asset the program reads, as key → file on disk. Used by the executable build to embed
 * them; only callable from a normal (node_modules) install.
 */
export function assetManifest(): Record<string, string> {
  const keys = new Set<string>([PACKAGE_JSON, ...THEMES, MERMAID_JS, ...SHIPPED_ICONS]);
  for (const key of SHIPPED_ICONS) {
    const info = shippedIconInfo(key);
    if (info) keys.add(info);
  }
  for (const { file } of CMU_FACES) keys.add(`${CMU_DIR}/${file}`);
  for (const { file } of LITERATA_FACES) keys.add(`${LITERATA_DIR}/${file}`);
  keys.add(SRGB_ICC);
  for (const { file } of [...INTER_FACES, ...INTER_MAGAZINE_FACES]) {
    keys.add(`${INTER_DIR}/${file}`);
  }
  for (const key of magazineAssets()) keys.add(key);
  for (const cssKey of [
    ...MANROPE_STYLESHEETS,
    ...MONO_STYLESHEETS,
    ...SERIF_STYLESHEETS,
    ...NEWSREADER_STYLESHEETS,
    ...FRAUNCES_STYLESHEETS,
    ...SOURCE_SERIF_STYLESHEETS,
    KATEX_CSS,
  ]) {
    keys.add(cssKey);
    for (const font of woff2References(cssKey, readTextAsset(cssKey))) keys.add(font);
  }
  return Object.fromEntries([...keys].sort().map((key) => [key, assetPath(key)]));
}
