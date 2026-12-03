import path from "node:path";
import { ExitCode } from "./exit-codes.js";
import { MdRenderError } from "./errors.js";
import { DEFAULT_LANG } from "./i18n.js";

export const PAGE_SIZES = ["A3", "A4", "A5", "Letter", "Legal", "Tabloid"] as const;
export type PageSize = (typeof PAGE_SIZES)[number];

export const ORIENTATIONS = ["portrait", "landscape"] as const;
export type Orientation = (typeof ORIENTATIONS)[number];

export type Margins = { top: string; right: string; bottom: string; left: string };

export const MERMAID_THEMES = ["default", "neutral", "dark", "forest", "base"] as const;
export type MermaidTheme = (typeof MERMAID_THEMES)[number];

export const MERMAID_FLIPS = ["auto", "never"] as const;
export type MermaidFlip = (typeof MERMAID_FLIPS)[number];

/** How flowcharts are laid out (docs/ESPECIFICACION_MERMAID_LAYOUT.md). */
export const MERMAID_LAYOUTS = ["classic", "smart"] as const;
export type MermaidLayout = (typeof MERMAID_LAYOUTS)[number];

export const BUILTIN_THEMES = [
  "antigravity",
  "antigravity-dark",
  "light",
  "dark",
  "academic_basic",
  "tech_magazine",
  "tech_magazine-dark",
  "preprint",
  "open_access",
  "popular_science",
] as const;
export type BuiltinTheme = (typeof BUILTIN_THEMES)[number];

/** Built-in themes with a dark page. */
export const isDarkTheme = (theme: string): boolean =>
  theme === "dark" || theme === "antigravity-dark" || theme === "tech_magazine-dark";

/** The magazine themes: a full-bleed cover and page margins drawn by the stylesheet. */
export const isMagazineTheme = (theme: string): boolean => theme.startsWith("tech_magazine");

export const COVER_TEXT_POSITIONS = ["top", "bottom"] as const;
export type CoverTextPosition = (typeof COVER_TEXT_POSITIONS)[number];

/** Colour of the cover text: dark ink for light pictures, light ink for dark ones. */
export const COVER_INKS = ["dark", "light"] as const;
export type CoverInk = (typeof COVER_INKS)[number];

export const TEXT_FONTS = ["manrope", "inter"] as const;
export type TextFont = (typeof TEXT_FONTS)[number];

export const DENSITIES = ["normal", "compact"] as const;

/** PDF to produce (popular_science theme): for screens, for the printer, or both. */
export const TARGETS = ["screen", "print", "both"] as const;
export type Target = (typeof TARGETS)[number];

/** Standard of the printer's PDF: PDF/X-4, or none (bleed and boxes, no output intent). */
export const PDFX_LEVELS = ["x4", "none"] as const;
export type PdfxLevel = (typeof PDFX_LEVELS)[number];

/**
 * Options that depend on the printer, not on the book: read from the command line and the config
 * file, never from the front matter.
 */
export const PRINT_OPTIONS = [
  "target",
  "bleed",
  "cropMarks",
  "padPages",
  "outputProfile",
  "outputCondition",
  "pdfx",
] as const;
export type Density = (typeof DENSITIES)[number];

/** Rendering options, merged from defaults < config file < front matter < command line. */
export interface DocumentOptions {
  pageSize: PageSize;
  /** CSS margin shorthand: 1 to 4 lengths in mm, cm, in or px. */
  margin: string;
  /** Single sides, overriding the shorthand (see `resolveMargins`). */
  marginTop?: string;
  marginRight?: string;
  marginBottom?: string;
  marginLeft?: string;
  orientation: Orientation;
  toc: boolean;
  /** Deepest heading level listed in the table of contents. */
  tocDepth: number;
  /** Default footer with "page / pages". Ignored when `footer` is set. */
  pageNumbers: boolean;
  /** Header/footer text; see render/header-footer.ts for placeholders and `|` columns. */
  header?: string;
  footer?: string;
  /**
   * Mermaid theme; when unset, the page theme's: "base" coloured from the Anti-Gravity tokens,
   * else "neutral" for light pages and "dark" for dark ones.
   */
  mermaidTheme?: MermaidTheme;
  /** Try several layouts of each flowchart and keep the one whose text prints largest. */
  mermaidAutofit: boolean;
  /** Whether autofit may turn a flowchart to the other axis (LR ↔ TB) when it reads far better. */
  mermaidFlip: MermaidFlip;
  /**
   * "smart" (the default): the compositional layout of docs/ESPECIFICACION_MERMAID_LAYOUT.md
   * (Phase 7), used for a flowchart when it prints better than classic by the calibrated
   * criterion (render/mermaid-score.ts). "classic": Mermaid's own layout with autofit.
   */
  mermaidLayout: MermaidLayout;
  /** Draw `collection:name` icons in flowcharts; when false they are taken out of the text. */
  icons: boolean;
  /** Icons in flowchart boxes about two lines of text tall, above the text (2), or one (1). */
  iconSize: 1 | 2;
  /**
   * Line width of the icons in flowchart boxes, on a 24-unit grid as Lucide's 2: every line an
   * icon draws is scaled by iconStroke / 2.
   */
  iconStroke: number;
  /** Text set diagonally across every page of the PDF, in the Anti-Gravity gradient. */
  watermark?: string;
  /** Soft fields of light (the Anti-Gravity gradient) in two corners of every PDF page. */
  watermarkField: boolean;
  /** Justify paragraphs in the PDF (body, quotes, alerts), breaking long words with hyphens. */
  justify: boolean;
  /** Typeface of the text: Manrope or Inter (code is always JetBrains Mono). */
  font: TextFont;
  /** Vertical spacing: "compact" tightens line height, paragraph and heading spacing. */
  density: Density;
  /** Base font size of the text, e.g. "10pt"; when unset, the theme's (10.5pt). */
  fontSize?: string;
  /** A built-in theme (BUILTIN_THEMES), or the absolute path of a stylesheet replacing it. */
  theme: string;
  /** Extra stylesheets (absolute paths), applied after the built-in theme. */
  css: string[];
  /** BCP 47 language of the document, e.g. "es" or "en". */
  lang: string;
  title?: string;
  subtitle?: string;
  /** Authors; `^1,2^` marks affiliation numbers as superscripts. */
  author?: string;
  date?: string;
  /** Label above the title, e.g. "Research article". */
  kicker?: string;
  /** Affiliations, numbered 1, 2… under the authors. */
  affiliations?: string[];
  /**
   * Summary shown under the title block: text (paragraphs separated by blank lines), or a
   * structured abstract, label → text ({ Antecedentes: …, Métodos: … }).
   */
  abstract?: string | Record<string, string>;
  keywords?: string[];
  /** Magazine themes: folder of cover pictures under tech_magazine/, and the masthead. */
  magazineName?: string;
  /** Magazine themes: number of the cover picture; a random one when unset. */
  cover?: number;
  /** Magazine themes: where the title sits on the cover. */
  coverText?: CoverTextPosition;
  /** Magazine themes: colour of the cover text; the magazine's own setting for a cover wins. */
  coverInk?: CoverInk;
  /**
   * Magazine, open_access and popular_science themes: accent colour (headings, rules, labels),
   * e.g. "#2f6bff".
   */
  accent?: string;
  /** Popular_science theme: second accent (title page bar, section breaks, pull quotes). */
  accentSecondary?: string;
  /** Number the `##` and `###` sections ("1 Introducción", "1.1 …"); on by default in preprint. */
  numberSections?: boolean;
  /** Preprint theme: text set sideways in the left margin of page 1, e.g. an arXiv identifier. */
  preprintStamp?: string;
  /** Authors with their affiliations, ORCID and e-mail; replaces `author` in the title block. */
  authors?: Author[];
  /** Open access theme: the journal, its issue and the article's record. */
  journal?: string;
  articleType?: string;
  volume?: string;
  articleNumber?: string;
  doi?: string;
  license?: string;
  received?: string;
  accepted?: string;
  published?: string;
  editor?: string;
  correspondence?: string;
  /** Open access theme: suggested citation; generated in Vancouver style when unset. */
  citation?: string;
  /** Short title and authors of the running head (and the citation's authors). */
  shortTitle?: string;
  shortAuthors?: string;
  /** Popular_science theme: the book's publisher, on the title page and the copyright page. */
  publisher?: string;
  /** Popular_science theme: the copyright page (edition, ISBN, copyright line, free text). */
  edition?: string;
  isbn?: string;
  copyright?: string;
  /** Paragraphs separated by blank lines: design, illustrations, printing… */
  credits?: string;
  /** Popular_science theme: a page of its own after the copyright page. */
  dedication?: string;
  /** Popular_science theme: the book's title in the running heads; `title` when unset. */
  runningTitle?: string;
  /** Popular_science theme: the screen PDF, the printer's PDF (`name.print.pdf`) or both. */
  target: Target;
  /** Printer's PDF: bleed on each side of the trimmed page, e.g. "3mm" or "0.125in". */
  bleed: string;
  /** Printer's PDF: crop marks outside the bleed. */
  cropMarks: boolean;
  /** Printer's PDF: blank pages at the end up to a multiple of this number. */
  padPages: number;
  /** Printer's PDF: the printer's CMYK ICC profile, embedded as the PDF/X output intent. */
  outputProfile?: string;
  /** Printer's PDF: the printing condition, e.g. "FOGRA39"; the profile's description if unset. */
  outputCondition?: string;
  /** Printer's PDF: PDF/X-4 (needs `outputProfile`) or none. */
  pdfx: PdfxLevel;
}

/** An author of `authors:`; `affiliations` are numbers in the `affiliations` list. */
export interface Author {
  name: string;
  affiliations?: number[];
  orcid?: string;
  email?: string;
  corresponding?: boolean;
}

export const DEFAULT_OPTIONS: DocumentOptions = {
  pageSize: "Letter",
  margin: "10mm",
  orientation: "portrait",
  toc: false,
  tocDepth: 3,
  pageNumbers: true,
  mermaidAutofit: true,
  mermaidFlip: "auto",
  mermaidLayout: "smart",
  icons: false,
  iconSize: 2,
  iconStroke: 1.5,
  font: "manrope",
  justify: true,
  watermarkField: false,
  density: "normal",
  theme: "antigravity",
  css: [],
  lang: DEFAULT_LANG,
  target: "screen",
  bleed: "3mm",
  cropMarks: false,
  padPages: 2,
  pdfx: "x4",
};

/** The magazine themes: two columns in Inter, with 16 mm side margins (the cover bleeds). */
const MAGAZINE_DEFAULTS: Partial<DocumentOptions> = {
  margin: "20mm 16mm 22mm",
  fontSize: "10.5pt",
  font: "inter",
};

/** The preprint theme: a LaTeX article, numbered sections, justified on wide margins. */
const PREPRINT_DEFAULTS: Partial<DocumentOptions> = {
  margin: "30mm 32mm 28mm",
  fontSize: "10pt",
  font: "inter",
  justify: true,
  numberSections: true,
};

/** The open_access theme: one justified column, numbered sections. */
const OPEN_ACCESS_DEFAULTS: Partial<DocumentOptions> = {
  margin: "20mm",
  fontSize: "10pt",
  font: "inter",
  justify: true,
  numberSections: true,
  license: "CC BY 4.0",
};

/**
 * The popular_science theme: an illustrated book on US Letter, Literata for the text (the theme
 * sets it) and Inter for captions, boxes and labels; margins top, outer, bottom, inner.
 */
const POPULAR_SCIENCE_DEFAULTS: Partial<DocumentOptions> = {
  pageSize: "Letter",
  margin: "24mm 22.9mm 26mm 24mm",
  fontSize: "10.25pt",
  font: "inter",
  justify: true,
  tocDepth: 1,
  mermaidTheme: "neutral",
};

/**
 * Defaults of a built-in theme, applied under every other layer: the academic theme sets its
 * two columns in smaller type on wider margins, with Inter for titles, captions and labels.
 */
export const THEME_DEFAULTS: Partial<Record<BuiltinTheme, Partial<DocumentOptions>>> = {
  academic_basic: { margin: "18mm 8mm", fontSize: "9.5pt", font: "inter" },
  tech_magazine: MAGAZINE_DEFAULTS,
  "tech_magazine-dark": MAGAZINE_DEFAULTS,
  preprint: PREPRINT_DEFAULTS,
  open_access: OPEN_ACCESS_DEFAULTS,
  popular_science: POPULAR_SCIENCE_DEFAULTS,
};

export class OptionsError extends MdRenderError {
  constructor(message: string) {
    super(message, ExitCode.Usage);
  }
}

const LENGTH = /^\d+(\.\d+)?(mm|cm|in|px)$/;

/** Parse a CSS margin shorthand into the four sides, or throw. */
export function parseMargin(margin: string): Margins {
  const parts = margin.trim().split(/\s+/);
  if (parts.length < 1 || parts.length > 4 || !parts.every((p) => LENGTH.test(p))) {
    throw new OptionsError(
      `invalid margin "${margin}": use 1 to 4 lengths in mm, cm, in or px, e.g. "20mm" or "15mm 20mm"`,
    );
  }
  const [top, right = top, bottom = top, left = right] = parts as [string, ...string[]];
  return { top, right, bottom, left };
}

const toCamel = (key: string) => key.replace(/[-_]([a-z])/g, (_m, c: string) => c.toUpperCase());

type Validator = (value: unknown, describe: string, baseDir: string) => unknown;

const isString = (v: unknown): v is string => typeof v === "string";

const text: Validator = (value, describe) => {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (isString(value) || typeof value === "number") return String(value);
  throw new OptionsError(`${describe} must be text`);
};

const bool: Validator = (value, describe) => {
  if (typeof value === "boolean") return value;
  throw new OptionsError(`${describe} must be true or false`);
};

const oneOf =
  (choices: readonly string[]): Validator =>
  (value, describe) => {
    const match = choices.find((c) => isString(value) && c.toLowerCase() === value.toLowerCase());
    if (match) return match;
    throw new OptionsError(`${describe} must be one of: ${choices.join(", ")}`);
  };

/** A CSS colour: #rgb, #rrggbb (with or without alpha), rgb()/hsl()/oklch() or a colour name. */
const COLOR =
  /^(#[0-9a-f]{3,4}|#[0-9a-f]{6}|#[0-9a-f]{8}|(rgb|rgba|hsl|hsla|oklch|oklab)\([\d\s.,%/+-]+\)|[a-z]+)$/i;

const color: Validator = (value, describe, baseDir) => {
  const raw = (text(value, describe, baseDir) as string).trim();
  if (COLOR.test(raw)) return raw;
  throw new OptionsError(`${describe} must be a CSS colour, e.g. "#2f6bff"`);
};

/** A folder name under tech_magazine/: no path separators, no "..". */
const folderName: Validator = (value, describe, baseDir) => {
  const raw = (text(value, describe, baseDir) as string).trim();
  if (raw && !/[\\/]/.test(raw) && raw !== "." && raw !== "..") return raw;
  throw new OptionsError(`${describe} must be the name of a folder inside tech_magazine/`);
};

const coverNumber: Validator = (value, describe) => {
  const number = Number(value);
  if (Number.isInteger(number) && number >= 0) return number;
  throw new OptionsError(`${describe} must be the number of a cover picture, e.g. 2 or "02"`);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) && !(value instanceof Date);

/** Text, or a map of labelled texts (a structured abstract). */
const abstract: Validator = (value, describe, baseDir) => {
  if (!isRecord(value)) return text(value, describe, baseDir);
  return Object.fromEntries(
    Object.entries(value).map(([label, part]) => [
      label,
      text(part, `${describe} (${label})`, baseDir) as string,
    ]),
  );
};

const ORCID = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/;

/** A list of authors: names, or { name, affiliations, orcid, email, corresponding }. */
const authors: Validator = (value, describe, baseDir) => {
  if (!Array.isArray(value)) throw new OptionsError(`${describe} must be a list of authors`);
  return value.map((entry, i) => {
    const where = `${describe} #${i + 1}`;
    if (!isRecord(entry)) return { name: text(entry, where, baseDir) as string };
    const author: Author = { name: text(entry.name, `${where}: name`, baseDir) as string };
    if (entry.affiliations !== undefined && entry.affiliations !== null) {
      const list = Array.isArray(entry.affiliations) ? entry.affiliations : [entry.affiliations];
      author.affiliations = list.map((n) => {
        const number = Number(n);
        if (Number.isInteger(number) && number >= 1) return number;
        throw new OptionsError(`${where}: affiliations must be numbers of the affiliations list`);
      });
    }
    if (entry.orcid !== undefined && entry.orcid !== null) {
      const orcid = String(entry.orcid)
        .trim()
        .replace(/^https?:\/\/orcid\.org\//, "");
      if (!ORCID.test(orcid)) {
        throw new OptionsError(`${where}: orcid must look like 0000-0002-1825-0097`);
      }
      author.orcid = orcid;
    }
    if (entry.email !== undefined && entry.email !== null) {
      author.email = text(entry.email, `${where}: email`, baseDir) as string;
    }
    if (entry.corresponding !== undefined) {
      author.corresponding = bool(
        entry.corresponding,
        `${where}: corresponding`,
        baseDir,
      ) as boolean;
    }
    return author;
  });
};

/** Text, or a list of texts (`keywords: [a, b]`). */
const textList: Validator = (value, describe, baseDir) => {
  const list = Array.isArray(value) ? value : [value];
  return list.map((item) => text(item, describe, baseDir) as string);
};

const length: Validator = (value, describe) => {
  const raw = text(value, describe, "") as string;
  const trimmed = raw.trim();
  if (LENGTH.test(trimmed)) return trimmed;
  throw new OptionsError(`${describe} must be a length in mm, cm, in or px, e.g. "10mm"`);
};

const MM_PER_UNIT: Record<string, number> = { mm: 1, cm: 10, in: 25.4, px: 25.4 / 96 };

/** A length ("3mm", "0.125in") in millimetres. */
export function lengthToMm(value: string): number {
  const match = /^(\d+(?:\.\d+)?)(mm|cm|in|px)$/.exec(value.trim());
  if (!match) throw new Error(`invalid length: ${value}`);
  return Number(match[1]) * MM_PER_UNIT[match[2]!]!;
}

/** Text size of the built-in themes (theme.css), when --font-size is not given. */
export const DEFAULT_FONT_SIZE = "10.5pt";

/** Font sizes accepted by --font-size, in points or pixels. */
const FONT_SIZE = /^(\d+(?:\.\d+)?)(pt|px)$/;
const FONT_SIZE_PT = { min: 6, max: 24 };

/** A font size in CSS pixels ("10.5pt" → 14). */
export function fontSizePx(size: string): number {
  const match = FONT_SIZE.exec(size);
  if (!match) throw new Error(`invalid font size: ${size}`);
  return match[2] === "pt" ? (Number(match[1]) * 4) / 3 : Number(match[1]);
}

const fontSize: Validator = (value, describe) => {
  const size = (text(value, describe, "") as string).trim();
  if (FONT_SIZE.test(size)) {
    const pt = (fontSizePx(size) * 3) / 4;
    if (pt >= FONT_SIZE_PT.min && pt <= FONT_SIZE_PT.max) return size;
  }
  throw new OptionsError(
    `${describe} must be a size in pt or px from ${FONT_SIZE_PT.min}pt to ${FONT_SIZE_PT.max}pt, e.g. "10pt"`,
  );
};

const VALIDATORS: Record<keyof DocumentOptions, Validator> = {
  pageSize: oneOf(PAGE_SIZES),
  margin: (value, describe) => {
    const margin = text(value, describe, "") as string;
    try {
      parseMargin(margin);
    } catch (error) {
      throw new OptionsError(`${describe}: ${(error as Error).message}`);
    }
    return margin;
  },
  marginTop: length,
  marginRight: length,
  marginBottom: length,
  marginLeft: length,
  orientation: oneOf(ORIENTATIONS),
  toc: bool,
  tocDepth: (value, describe) => {
    const depth = Number(value);
    if (Number.isInteger(depth) && depth >= 1 && depth <= 6) return depth;
    throw new OptionsError(`${describe} must be a whole number from 1 to 6`);
  },
  pageNumbers: bool,
  header: text,
  footer: text,
  mermaidTheme: oneOf(MERMAID_THEMES),
  mermaidAutofit: bool,
  mermaidFlip: oneOf(MERMAID_FLIPS),
  mermaidLayout: oneOf(MERMAID_LAYOUTS),
  icons: bool,
  iconSize: (value, describe) => {
    const size = typeof value === "string" ? value.trim() : value;
    if (size === 1 || size === 2 || size === "1" || size === "2") return Number(size);
    throw new OptionsError(`${describe} must be 1 or 2 (lines of text)`);
  },
  iconStroke: (value, describe) => {
    const width = typeof value === "string" && value.trim() === "" ? NaN : Number(value);
    if (Number.isFinite(width) && width >= 0.5 && width <= 4) return width;
    throw new OptionsError(`${describe} must be a number from 0.5 to 4, e.g. 1.5 or 2`);
  },
  font: oneOf(TEXT_FONTS),
  justify: bool,
  watermark: text,
  watermarkField: bool,
  density: oneOf(DENSITIES),
  fontSize,
  theme: (value, describe, baseDir) => {
    const theme = text(value, describe, baseDir) as string;
    const builtin = BUILTIN_THEMES.find((t) => t === theme.toLowerCase());
    if (builtin) return builtin;
    if (/\.css$/i.test(theme)) return path.resolve(baseDir, theme);
    throw new OptionsError(`${describe} must be ${BUILTIN_THEMES.join(", ")} or a .css file`);
  },
  css: (value, describe, baseDir) => {
    const list = Array.isArray(value) ? value : [value];
    if (!list.every(isString)) throw new OptionsError(`${describe} must be a file path or a list`);
    return list.map((file) => path.resolve(baseDir, file));
  },
  lang: text,
  title: text,
  subtitle: text,
  author: text,
  date: text,
  kicker: text,
  affiliations: textList,
  abstract,
  keywords: textList,
  magazineName: folderName,
  cover: coverNumber,
  coverText: oneOf(COVER_TEXT_POSITIONS),
  coverInk: oneOf(COVER_INKS),
  accent: color,
  accentSecondary: color,
  numberSections: bool,
  preprintStamp: text,
  authors,
  journal: text,
  articleType: text,
  volume: text,
  articleNumber: text,
  doi: text,
  license: text,
  received: text,
  accepted: text,
  published: text,
  editor: text,
  correspondence: text,
  citation: text,
  shortTitle: text,
  shortAuthors: text,
  publisher: text,
  edition: text,
  isbn: text,
  copyright: text,
  credits: text,
  dedication: text,
  runningTitle: text,
  target: oneOf(TARGETS),
  bleed: (value, describe, baseDir) => {
    const bleed = length(value, describe, baseDir) as string;
    if (lengthToMm(bleed) <= 10) return bleed;
    throw new OptionsError(`${describe} must be at most 10mm, e.g. "3mm" or "0.125in"`);
  },
  cropMarks: bool,
  padPages: (value, describe) => {
    const pages = Number(value);
    if (Number.isInteger(pages) && pages >= 1 && pages <= 64) return pages;
    throw new OptionsError(`${describe} must be a whole number from 1 to 64, e.g. 2, 4 or 16`);
  },
  outputProfile: (value, describe, baseDir) =>
    path.resolve(baseDir, (text(value, describe, baseDir) as string).trim()),
  outputCondition: text,
  pdfx: oneOf(PDFX_LEVELS),
};

/**
 * Validate options from a config file, front matter or the command line.
 *
 * Keys may be camelCase or kebab-case (`page-size`). Unknown keys are ignored so front matter can
 * hold other metadata. Relative CSS paths resolve against `baseDir`.
 */
export function normalizeOptions(
  raw: Record<string, unknown>,
  source: string,
  baseDir: string,
  /** How to name a key in error messages (e.g. as a command-line flag). */
  label: (key: string) => string = (key) => `"${key}"`,
): Partial<DocumentOptions> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (value === undefined || value === null) continue;
    // `landscape: true` is kept as a shorthand for `orientation: landscape`.
    if (toCamel(key) === "landscape") {
      const landscape = bool(value, `${source}: ${label(key)}`, baseDir);
      result.orientation = landscape ? "landscape" : "portrait";
      continue;
    }
    const name = toCamel(key) as keyof DocumentOptions;
    const validate = VALIDATORS[name];
    if (!validate) continue;
    result[name] = validate(value, `${source}: ${label(key)}`, baseDir);
  }
  return result as Partial<DocumentOptions>;
}

const SIDES = ["marginTop", "marginRight", "marginBottom", "marginLeft"] as const;

/**
 * Merge option layers, later ones winning. CSS lists accumulate instead of replacing. A layer
 * that sets the `margin` shorthand also replaces single-side margins from earlier layers, so
 * `--margin 15mm` on the command line is not partly undone by `marginLeft` in a config file.
 * The defaults of the chosen built-in theme (THEME_DEFAULTS) go under every layer.
 */
export function mergeOptions(...layers: Partial<DocumentOptions>[]): DocumentOptions {
  const theme = layers.reduce<string>((t, layer) => layer.theme ?? t, DEFAULT_OPTIONS.theme);
  const themeDefaults = THEME_DEFAULTS[theme as BuiltinTheme];
  const merged: DocumentOptions = { ...DEFAULT_OPTIONS, css: [] };
  for (const layer of themeDefaults ? [themeDefaults, ...layers] : layers) {
    const { css, ...rest } = layer;
    if (rest.margin !== undefined) for (const side of SIDES) delete merged[side];
    Object.assign(merged, rest);
    if (css) merged.css.push(...css);
  }
  return merged;
}

/** The four page margins: the `margin` shorthand, with single-side options on top. */
export function resolveMargins(options: DocumentOptions): Margins {
  const base = parseMargin(options.margin);
  return {
    top: options.marginTop ?? base.top,
    right: options.marginRight ?? base.right,
    bottom: options.marginBottom ?? base.bottom,
    left: options.marginLeft ?? base.left,
  };
}

/** Edit distance between two strings (insertions, deletions, substitutions). */
function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + cost);
    }
    previous = current;
  }
  return previous[b.length]!;
}

const toKebab = (key: string) => key.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());

/** Every option name accepted in a config file, in camelCase. */
export const OPTION_KEYS: readonly string[] = [...Object.keys(VALIDATORS), "landscape"];

export interface UnknownOption {
  key: string;
  /** Closest known option, written in the same style (camelCase or kebab-case) as `key`. */
  suggestion?: string;
}

/**
 * Keys that are not options, with the closest known option when one is near: catches typos
 * such as "pagesize" or "margn" that would otherwise be ignored silently.
 */
export function unknownOptions(raw: Record<string, unknown>): UnknownOption[] {
  const unknown: UnknownOption[] = [];
  for (const key of Object.keys(raw)) {
    if (OPTION_KEYS.includes(toCamel(key))) continue;
    const plain = key.toLowerCase().replace(/[-_]/g, "");
    let best: string | undefined;
    let bestDistance = Infinity;
    for (const known of OPTION_KEYS) {
      const distance = editDistance(plain, known.toLowerCase());
      if (distance < bestDistance) {
        best = known;
        bestDistance = distance;
      }
    }
    const close = best !== undefined && bestDistance <= Math.max(1, Math.floor(plain.length / 4));
    const suggestion = close ? (key.includes("-") ? toKebab(best!) : best) : undefined;
    unknown.push({ key, suggestion });
  }
  return unknown;
}
