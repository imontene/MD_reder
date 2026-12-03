import { MERMAID_JS, readTextAsset } from "../assets.js";
import type { Diagnostic } from "../diagnostics.js";
import type { MermaidBlock } from "../markdown/env.js";
import type { MermaidFlip, MermaidLayout, MermaidTheme, TextFont } from "../options.js";
import { mermaidPlaceholder } from "../markdown/mermaid.js";
import type { Page } from "puppeteer-core";
import type { BrowserSession } from "./browser.js";
import { FONT_FAMILIES, fontFaceCss, fontStack } from "./fonts.js";
import {
  FILL_PROBE,
  FILL_PROBE_STEP,
  finishDiagram,
  MERMAID_THEME_CSS,
  SUBGRAPH_TITLE_MARGIN,
} from "./mermaid-style.js";
import { escapeHtml } from "../html.js";
import { composeDiagram, parseDirectives, REGISTER_LAYOUTS } from "./mermaid-compose/index.js";
import { EQUAL_FRAMES_STEP } from "./mermaid-frames.js";
import {
  ICON_CSS,
  ICON_STYLES,
  iconCollections,
  withIcons,
  type IconCollection,
} from "./mermaid-icons.js";
import {
  BRIDGES_STEP,
  CLEAR_LABELS_STEP,
  onSvg,
  READING_ORDER_STEP,
  SMALL_SIGNS_STEP,
} from "./mermaid-retouch.js";
import { equalizeBoxes, READ_BOXES, readBoxes, WIDTH_SCOPES } from "./mermaid-equal.js";
import {
  compare,
  failures,
  GRID_MARGIN,
  MEASURE_DRAWING,
  MIN_SCALE,
  measureDrawing,
  type Measures,
} from "./mermaid-score.js";
import {
  authorConfigured,
  candidate,
  chooseCandidate,
  flipWorthTrying,
  flippedDirection,
  flowchartHeader,
  withDirection,
  WRAPPING_WIDTHS,
  wrapsExhausted,
  type Candidate,
  type Fit,
} from "./mermaid-fit.js";

export { MERMAID_THEMES, type MermaidTheme } from "../options.js";

/** Width of the text column on A4 with 20 mm margins. */
const DEFAULT_WIDTH_PX = 642;

/** 10.5pt, the built-in themes' text size (Mermaid's own default is 16px). */
const DEFAULT_FONT_PX = 14;

/** How autofit laid out a flowchart (see render/mermaid-fit.ts). */
export interface DiagramLayout {
  /** Label wrapping width in px; undefined is Mermaid's default. */
  wrap: number | undefined;
  /** Main direction turned to the other axis, e.g. "LR→TB"; undefined when kept. */
  turned?: string;
  /** Printed scale and height (CSS px) as written and as chosen. */
  baseScale: number;
  scale: number;
  baseHeight: number;
  height: number;
  /** Layouts rendered to choose this one. */
  tried: number;
}

export type DiagramResult =
  | {
      svg: string;
      /** Printed scale (1 = natural size), when the SVG could be measured. */
      scale?: number;
      /** Set for flowcharts considered by autofit. */
      layout?: DiagramLayout;
      /** Set for flowcharts considered by the smart layout (--mermaid-layout smart). */
      smart?: SmartReport;
    }
  | { error: string };

/** What the smart layout did with a flowchart (docs/ESPECIFICACION_MERMAID_LAYOUT.md). */
export type SmartReport =
  | {
      used: true;
      /** Engine that placed it, e.g. "serpentine 3×3". */
      engine: string;
      /** Why it won (§5.3): "more compact", "better centred", "asked for"… */
      why: string;
      /** Printed scale and height (CSS px) of classic and of the smart drawing. */
      baseScale: number;
      scale: number;
      baseHeight: number;
      height: number;
    }
  | { used: false; reason: string };

/** One drawing of a flowchart that the smart layout weighs (for the blind gallery's tools). */
export interface Contender {
  /** "classic", "classic turned TB→LR", or the smart engine ("serpentine 3×3"). */
  label: string;
  svg: string;
  measures: Measures;
}

export interface MermaidRenderOptions {
  theme?: MermaidTheme;
  /** Width of the text column, so diagrams are laid out at their printed size. */
  widthPx?: number;
  /**
   * Width of a wide diagram (` ```mermaid wide `), when it differs from `widthPx`: the book's
   * text and side columns together.
   */
  wideWidthPx?: number;
  /** Text size of the document in CSS pixels, so diagram labels match the body text. */
  fontPx?: number;
  /** Tallest a diagram may print (the page's text height), in CSS px; Infinity for HTML. */
  pageHeightPx?: number;
  /** Search label wrapping widths (and, with `flip`, the other axis) for each flowchart. */
  autofit?: boolean;
  flip?: MermaidFlip;
  /** Text font of the document, used for diagram labels too. */
  font?: TextFont;
  /** Extra Mermaid theme variables (the Anti-Gravity colours for the "base" theme). */
  themeVariables?: Record<string, string | boolean>;
  /** Layout of flowcharts: classic (Mermaid's, with autofit) or smart (compositional). */
  layout?: MermaidLayout;
  /**
   * Icon collections a label's `collection:name` may name (mermaid-icons.ts); by default, the
   * ones that ship with mdrender.
   */
  icons?: Map<string, IconCollection>;
  /** Line width of the icons, on a 24-unit grid as Lucide's 2 (default: DEFAULT_ICON_STROKE). */
  iconStroke?: number;
  /** Draw the icons (default); when false they are taken out of the text. */
  drawIcons?: boolean;
  /** Icons in boxes 1 or 2 lines of text tall (default: DEFAULT_ICON_SIZE). */
  iconSize?: 1 | 2;
  /**
   * Called with the drawings the smart layout weighed for each flowchart, in the order they
   * compete, and the engine its archetype's alternative drew (or undefined). Tools only.
   */
  onContenders?: (block: number, contenders: Contender[]) => void;
}

/**
 * A blank page with the document font, Mermaid, FILL_PROBE and, with `smart`, the layouts of the
 * smart layout (render/mermaid-compose). It holds no user content; the caller closes it.
 */
export async function openMermaidPage(
  session: BrowserSession,
  { font, widthPx, smart }: { font: TextFont; widthPx: number; smart: boolean },
): Promise<Page> {
  mermaidJs ??= readTextAsset(MERMAID_JS);
  const page = await session.newPage();
  try {
    await page.setContent(
      `<!doctype html><html><head><meta charset="utf-8"><style>${fontFaceCss(font)}
body { margin: 0; width: ${widthPx}px; font-family: ${fontStack(font)}; }</style>
</head><body></body></html>`,
    );
    await page.evaluate(mermaidJs);
    await page.evaluate(`globalThis.mdrFillProbe = ${FILL_PROBE};`);
    if (smart) {
      await page.evaluate(REGISTER_LAYOUTS);
      await page.evaluate(`globalThis.mdrMeasureDrawing = ${MEASURE_DRAWING};`);
      await page.evaluate(`globalThis.mdrReadBoxes = ${READ_BOXES};`);
      // Reading order, small signs, bridges, clear labels and frames as one block, in one reading of the
      // SVG (mermaid-retouch.ts, mermaid-frames.ts).
      const touches = [
        READING_ORDER_STEP,
        SMALL_SIGNS_STEP,
        BRIDGES_STEP,
        CLEAR_LABELS_STEP,
        EQUAL_FRAMES_STEP,
      ];
      await page.evaluate(`globalThis.mdrTouch = ${onSvg(touches)};`);
      // The touches and FILL_PROBE in one reading; FILL_PROBE alone for what is no flowchart.
      await page.evaluate(
        `globalThis.mdrTouchProbe = (s) => { const t = (${onSvg([...touches, FILL_PROBE_STEP])})(s); return t === s ? mdrFillProbe(s) : t; };`,
      );
    }
    await page.evaluate(async (family: string) => {
      // Runs in the browser. The project is compiled without DOM types, hence PageGlobals.
      const { document } = globalThis as unknown as PageGlobals;
      // Load the font weights Mermaid uses before it measures any text.
      await Promise.all(
        ["400", "600", "700"].map((w) => document.fonts.load(`${w} 16px "${family}"`)),
      );
    }, FONT_FAMILIES[font]);
    return page;
  } catch (error) {
    await page.close();
    throw error;
  }
}

/**
 * Room kept for a heading printed together with the diagram below it (see keep-with-heading in
 * theme.css, where the same allowance is subtracted), in multiples of the text size.
 */
export const HEADING_ALLOWANCE_EM = 5;

let mermaidJs: string | undefined;

/** Mermaid's own label wrapping width, when the configuration sets none. */
export const DEFAULT_WRAP = 200;

/**
 * Printed scale a drawing may lose to have boxes of one size (render/mermaid-equal.ts): the
 * author chose the drawing with even boxes even when it printed somewhat smaller.
 */
export const EQUAL_BOXES_LOSS = 0.05;

/**
 * How far behind the best drawing so far a candidate may be (in page height, or in the grid
 * measure beyond its margin) and still be drawn again with boxes of one size: evening changes
 * a drawing's height a little and its grid hardly, so one further behind cannot win.
 */
export const EVEN_REACH = 0.1;

/**
 * The Mermaid configuration of a diagram; classic and smart draw with the same one. `css` is
 * added to the theme CSS (the sizes of boxes of one size).
 */
export function mermaidConfig(
  theme: MermaidTheme,
  font: TextFont,
  fontPx: number,
  wrap: number | undefined,
  themeVariables: Record<string, string | boolean> = {},
  css = "",
) {
  const fontFamily = fontStack(font);
  return {
    startOnLoad: false,
    securityLevel: "strict",
    theme,
    fontFamily,
    // Sequence diagrams take their text sizes from here, the others from themeVariables.
    fontSize: fontPx,
    themeVariables: { ...themeVariables, fontFamily, fontSize: `${fontPx}px` },
    htmlLabels: true,
    // Rounded corners, bold subgraph titles, see-through fills (render/mermaid-style.ts).
    themeCSS: MERMAID_THEME_CSS + css,
    // Actors only at the top of sequence diagrams: repeating them below costs height.
    sequence: { mirrorActors: false },
    flowchart: {
      // Room for the header band behind subgraph titles (render/mermaid-style.ts).
      subGraphTitleMargin: SUBGRAPH_TITLE_MARGIN,
      ...(wrap === undefined ? {} : { wrappingWidth: wrap }),
    },
  };
}

/**
 * Render Mermaid diagrams to SVG in a blank page that holds no user content: only the diagram
 * sources are passed in, as data. Mermaid runs with `securityLevel: "strict"`. With `autofit`,
 * flowcharts are rendered in several layouts and the one whose text prints largest is kept.
 */
export async function renderMermaid(
  session: BrowserSession,
  blocks: MermaidBlock[],
  options: MermaidRenderOptions = {},
): Promise<DiagramResult[]> {
  const {
    theme = "neutral",
    widthPx = DEFAULT_WIDTH_PX,
    fontPx = DEFAULT_FONT_PX,
    pageHeightPx = Infinity,
    autofit = true,
    flip = "auto",
    font = "manrope",
  } = options;

  const smartLayout = options.layout === "smart";
  // Icons before the text (mermaid-icons.ts): sources rewritten for Mermaid, and their pack.
  const icons = withIcons(
    blocks.map((b) => b.source),
    options.icons ?? iconCollections().collections,
    { draw: options.drawIcons, stroke: options.iconStroke, size: options.iconSize },
  );
  blocks = blocks.map((b, i) => ({ ...b, source: icons.sources[i]! }));
  const iconCss = icons.pack ? ICON_CSS : "";
  const withPack = async (p: Page) => {
    if (icons.pack)
      await p.evaluate(
        (pack: unknown, styles: string) => {
          const { mermaid } = globalThis as unknown as {
            mermaid: { registerIconPacks(packs: { name: string; icons: unknown }[]): void };
          };
          const own = (0, eval)(styles) as (pack: unknown) => unknown;
          mermaid.registerIconPacks([{ name: "fak", icons: own(pack) }]);
        },
        icons.pack,
        ICON_STYLES,
      );
    return p;
  };
  // The page is as wide as the widest diagram it lays out: a book's wide ones take the side
  // column too.
  const pageWidthPx = Math.max(widthPx, options.wideWidthPx ?? 0);
  const page = await withPack(
    await openMermaidPage(session, { font, widthPx: pageWidthPx, smart: smartLayout }),
  );
  /** A second page for the smart engines, opened when a flowchart first needs it. */
  let engines: Page | undefined;
  const enginePage = async () =>
    (engines ??= await withPack(
      await openMermaidPage(session, { font, widthPx: pageWidthPx, smart: true }),
    ));
  try {
    /**
     * Drawings already made for this diagram, by source, wrapping width and extra CSS: the smart
     * layout's turned candidate is often one autofit drew already. An SVG keeps the id it was
     * drawn with, which stays unique in the document.
     */
    let drawn = new Map<string, Promise<{ svg: string } | { error: string }>>();
    /** Each finished drawing's SVG before the finish, to touch it later (smart layout). */
    let unfinished = new Map<string, string>();
    /**
     * A drawing of a flowchart. With `touched` in the smart layout, Mermaid's drawing gets the
     * touches of mermaid-retouch.ts and mermaid-frames.ts (reading order, small signs, clear
     * labels, frames as one block); autofit's tries go without them, which change neither a
     * drawing's size nor its print, and the one it keeps is touched after (touch).
     */
    const render = (
      source: string,
      id: string,
      wrap: number | undefined,
      css = "",
      touched = true,
    ) => {
      const key = JSON.stringify([source, wrap ?? null, css, touched]);
      let made = drawn.get(key);
      if (!made) drawn.set(key, (made = draw(source, id, wrap, css, touched)));
      return made;
    };
    const draw = (
      source: string,
      id: string,
      wrap: number | undefined,
      css: string,
      touched: boolean,
    ) =>
      page
        .evaluate(
          async (source: string, id: string, config: Record<string, unknown>, touch: boolean) => {
            const { mermaid, mdrFillProbe, mdrTouchProbe } = globalThis as unknown as PageGlobals;
            // Each render sets the whole configuration, so one layout never leaks into the next.
            mermaid.initialize(config);
            try {
              const { svg } = await mermaid.render(id, source);
              // Each shape's computed colour is noted for finishDiagram (mermaid-style.ts).
              return { svg: touch && mdrTouchProbe ? mdrTouchProbe(svg) : mdrFillProbe(svg) };
            } catch (error) {
              return { error: String((error as Error)?.message ?? error) };
            }
          },
          source,
          id,
          mermaidConfig(theme, font, fontPx, wrap, options.themeVariables, css + iconCss),
          smartLayout && touched,
        )
        .then((result: { svg: string } | { error: string }) => {
          if (!("svg" in result)) return result;
          // The finish keeps each diagram's size, so autofit measures it the same.
          const svg = finishDiagram(result.svg);
          if (smartLayout && !touched) unfinished.set(svg, result.svg);
          return { svg };
        });
    /** A drawing autofit kept, with the touches of the smart layout. */
    const touch = async (svg: string): Promise<string> => {
      const before = unfinished.get(svg);
      if (!before) return svg;
      const after = await page.evaluate(
        (svg: string) => (globalThis as unknown as PageGlobals).mdrTouch?.(svg) ?? svg,
        before,
      );
      return after === before ? svg : finishDiagram(after);
    };

    /**
     * The best drawing of a flowchart in the smart layout (§5.3): classic as autofit chose it,
     * classic on the other axis (with autofit and flip "auto", when autofit did not turn it)
     * and the smart engine's drawing compete by the stepped rule, in that order; the author can
     * ask for smart with `%% @layout: smart` or `%% @archetype:`, or for classic.
     */
    const smartOr = async (
      classic: { svg: string; scale?: number; layout?: DiagramLayout },
      block: MermaidBlock,
      index: number,
      id: string,
      fit: Fit,
      wrap: number | undefined,
    ): Promise<DiagramResult> => {
      const header = flowchartHeader(block.source);
      if (options.layout !== "smart" || !header) return classic;
      const hints = parseDirectives(block.source);
      const keep = (reason: string): DiagramResult => ({
        ...classic,
        smart: { used: false, reason },
      });
      if (hints.layout === "classic") return keep("%% @layout: classic");
      const forced = hints.layout === "smart" || hints.archetype !== undefined;
      if (authorConfigured(block.source) && !forced) return keep("configured by the author");
      const measure = (svg: string) => measureDrawing(page, svg, fit);
      // The drawing autofit kept, touched as every smart drawing is.
      classic = { ...classic, svg: await touch(classic.svg) };
      const turnedTo = flippedDirection(header.direction);
      const cap = wrap ?? DEFAULT_WRAP;

      type Entry = Contender & { result: DiagramResult };
      /** A ring drawn round (not the rectangle of four steps): the grid step leaves it out. */
      const roundRing = (label: string) =>
        label.startsWith("flywheel") && !label.includes("rectangle");
      const versus = (incumbent: Entry, challenger: Entry) =>
        compare(incumbent.measures, challenger.measures, fit.height, {
          grid: !roundRing(incumbent.label) && !roundRing(challenger.label),
        });
      /**
       * Whether a drawing could still win once its boxes are evened. Evening changes a drawing's
       * height a little and its grid hardly: one that loses to the best so far on a hard
       * condition, is less compact or less tidy by more than EVEN_REACH, or is level with it
       * (the best keeps a tie) keeps its boxes as they are, which saves drawing it again (and
       * its engine's plan). On the author's 92 diagrams no choice changes.
       */
      const mightWin = (challenger: Entry, against: Entry[]) => {
        let best = against[0]!;
        for (const other of against.slice(1)) if (versus(best, other).challenger) best = other;
        const verdict = versus(best, challenger);
        if (verdict.challenger) return true;
        if (failures(challenger.measures).length > failures(best.measures).length) return false;
        const base = Number.isFinite(fit.height) ? fit.height : best.measures.printedHeight;
        if (verdict.why === "less compact")
          return (
            (challenger.measures.printedHeight - best.measures.printedHeight) / base <= EVEN_REACH
          );
        if (verdict.why === "less tidy")
          return best.measures.grid - challenger.measures.grid <= GRID_MARGIN + EVEN_REACH;
        // Level with the best ("no clear gain", or only less centred): the best keeps a tie.
        return false;
      };
      let drawings = 0;
      /** A classic drawing with extra CSS: undefined when Mermaid fails. */
      const redraw = (source: string, css: string) =>
        render(source, `${id}-even-${++drawings}`, wrap, css).then((r) =>
          "svg" in r ? r.svg : undefined,
        );
      /**
       * The drawing with boxes of one size (render/mermaid-equal.ts), when it prints at most
       * EQUAL_BOXES_LOSS smaller and fails no more hard conditions; else the drawing as it was.
       */
      const evenly = async (
        entry: Entry,
        source: string,
        cap: number,
        draw: (source: string, css: string) => Promise<string | undefined>,
      ): Promise<Entry> => {
        // A drawing printed too small does not compete: no need to even it.
        if (hints.boxes === "natural" || entry.measures.scale < MIN_SCALE) return entry;
        const boxes = await readBoxes(page, entry.svg);
        let equal: { svg: string; measures: Measures } | undefined;
        for (const scope of WIDTH_SCOPES) {
          const drawn = await equalizeBoxes(page, source, entry.svg, cap, draw, scope, boxes);
          if (!drawn) continue;
          const measures = await measure(drawn.svg);
          if (
            failures(measures).length <= failures(entry.measures).length &&
            measures.scale >= entry.measures.scale - EQUAL_BOXES_LOSS
          ) {
            equal = { svg: drawn.svg, measures };
            break;
          }
        }
        if (!equal) return entry;
        const { measures } = equal;
        const result = entry.result as Extract<DiagramResult, { svg: string }>;
        return {
          label: `${entry.label}, equal boxes`,
          svg: equal.svg,
          measures,
          result: {
            ...result,
            svg: equal.svg,
            scale: measures.scale,
            ...(result.layout && {
              layout: {
                ...result.layout,
                scale: measures.scale,
                height: measures.printedHeight,
              },
            }),
          },
        };
      };

      const config = mermaidConfig(theme, font, fontPx, wrap, options.themeVariables, iconCss);
      const labelShift = (SUBGRAPH_TITLE_MARGIN.top + SUBGRAPH_TITLE_MARGIN.bottom) / 2;
      // The smart engine measures, plans and draws in a page of its own, while classic and
      // classic turned are evened in this one: the two run at once.
      const second = await enginePage();
      const composing = composeDiagram(
        second,
        block.source,
        `${id}-smart`,
        config,
        fit,
        labelShift,
        hints,
        flip,
      ).catch((error: unknown) => ({ fallback: String((error as Error)?.message ?? error) }));
      const classicSource = classic.layout?.turned
        ? withDirection(block.source, header, turnedTo)
        : block.source;
      const entries: Entry[] = [
        await evenly(
          {
            label: classic.layout?.turned ? `classic turned ${classic.layout.turned}` : "classic",
            svg: classic.svg,
            measures: await measure(classic.svg),
            result: classic,
          },
          classicSource,
          cap,
          redraw,
        ),
      ];
      if (autofit && flip === "auto" && !classic.layout?.turned) {
        const turnedSource = withDirection(block.source, header, turnedTo);
        const turned = await render(turnedSource, `${id}-turned`, wrap);
        if ("svg" in turned) {
          const measures = await measure(turned.svg);
          const layout = classic.layout;
          const entry: Entry = {
            label: `classic turned ${header.direction}→${turnedTo}`,
            svg: turned.svg,
            measures,
            result: {
              svg: turned.svg,
              scale: measures.scale,
              layout: {
                wrap,
                turned: `${header.direction}→${turnedTo}`,
                baseScale: layout?.baseScale ?? entries[0]!.measures.scale,
                scale: measures.scale,
                baseHeight: layout?.baseHeight ?? entries[0]!.measures.printedHeight,
                height: measures.printedHeight,
                tried: (layout?.tried ?? 1) + 1,
              },
            },
          };
          entries.push(
            mightWin(entry, entries) ? await evenly(entry, turnedSource, cap, redraw) : entry,
          );
        }
      }
      const composed = await composing;
      let smart: Entry | undefined;
      if (!("fallback" in composed)) {
        const measures = await measure(composed.svg);
        let engine = composed.engine;
        // The ring may draw its labels at Mermaid's own wrapping width (mermaid-compose).
        const ringCap = engine.startsWith("flywheel") ? Math.min(cap, DEFAULT_WRAP) : cap;
        const entry: Entry = {
          label: engine,
          svg: composed.svg,
          measures,
          result: { svg: composed.svg, scale: measures.scale },
        };
        smart =
          !forced && !mightWin(entry, entries)
            ? entry
            : await evenly(entry, block.source, ringCap, async (source, css) => {
                const again = await composeDiagram(
                  second,
                  source,
                  `${id}-smart-even-${++drawings}`,
                  mermaidConfig(theme, font, fontPx, wrap, options.themeVariables, css + iconCss),
                  fit,
                  labelShift,
                  hints,
                  flip,
                );
                if ("fallback" in again) return undefined;
                engine = again.engine;
                return again.svg;
              });
        if (smart.svg !== composed.svg) smart.label = `${engine}, equal boxes`;
        entries.push(smart);
      }
      options.onContenders?.(
        index,
        entries.map(({ label, svg, measures }) => ({ label, svg, measures })),
      );

      // The stepped rule, pairwise from classic; the author's request settles it.
      let best = entries[0]!;
      let why = "";
      const lost: string[] = [];
      for (const challenger of entries.slice(1)) {
        const verdict =
          challenger === smart && forced
            ? { challenger: true, why: "asked for" }
            : versus(best, challenger);
        if (verdict.challenger) {
          if (best !== entries[0]) lost.push(`${best.label}: beaten`);
          best = challenger;
          why = verdict.why;
        } else lost.push(`${challenger.label}: ${verdict.why}`);
      }
      const base = entries[0]!.measures;
      if (best === smart)
        return {
          ...smart.result,
          smart: {
            used: true,
            engine: smart.label,
            why,
            baseScale: base.scale,
            scale: smart.measures.scale,
            baseHeight: base.printedHeight,
            height: smart.measures.printedHeight,
          },
        };
      const reasons = [
        ...("fallback" in composed ? [composed.fallback] : []),
        ...lost.filter((l) => !l.endsWith(": beaten")),
      ];
      return {
        ...best.result,
        smart: {
          used: false,
          reason:
            best === entries[0]
              ? reasons.join("; ")
              : [`${best.label} won: ${why}`, ...reasons].join("; "),
        },
      };
    };

    const results: DiagramResult[] = [];
    for (const [i, block] of blocks.entries()) {
      drawn = new Map();
      unfinished = new Map();
      const id = `mermaid-${i + 1}`;
      const fit: Fit = {
        width: block.wide && options.wideWidthPx ? options.wideWidthPx : widthPx,
        height: block.afterHeading ? pageHeightPx - HEADING_ALLOWANCE_EM * fontPx : pageHeightPx,
      };
      const written = await render(block.source, id, undefined, "", false);
      if ("error" in written) {
        results.push(written);
        continue;
      }
      const base = candidate(written.svg, undefined, false, fit);
      const header = flowchartHeader(block.source);
      if (!autofit || !base || !header || authorConfigured(block.source)) {
        results.push(
          await smartOr({ svg: written.svg, scale: base?.scale }, block, i, id, fit, undefined),
        );
        continue;
      }

      let tried = 1;
      const candidates: Candidate[] = [base];
      const tryWraps = async (source: string, flipped: boolean) => {
        let previous = flipped ? undefined : base;
        for (const wrap of WRAPPING_WIDTHS) {
          if (!flipped && wrap === undefined) continue; // that is `base`
          const rendered = await render(source, `${id}-${tried}`, wrap, "", false);
          tried++;
          if ("error" in rendered) continue;
          const next = candidate(rendered.svg, wrap, flipped, fit);
          if (!next) continue;
          candidates.push(next);
          if (wrapsExhausted(next, previous, fit)) break;
          previous = next;
        }
      };

      await tryWraps(block.source, false);
      let chosen = chooseCandidate(candidates, base);
      const turnedTo = flippedDirection(header.direction);
      if (flip === "auto" && flipWorthTrying(chosen)) {
        await tryWraps(withDirection(block.source, header, turnedTo), true);
        chosen = chooseCandidate(candidates, base);
      }
      // Candidate ids ("mermaid-2-3") stay unique in the document, and its styles are scoped
      // to that id, so the chosen SVG is used as rendered.
      const classic = {
        svg: chosen.svg,
        scale: chosen.scale,
        layout: {
          wrap: chosen.wrap,
          turned: chosen.flipped ? `${header.direction}→${turnedTo}` : undefined,
          baseScale: base.scale,
          scale: chosen.scale,
          baseHeight: Math.round(base.height * base.scale),
          height: Math.round(chosen.height * chosen.scale),
          tried,
        },
      };
      results.push(await smartOr(classic, block, i, id, fit, chosen.wrap));
    }
    return results;
  } finally {
    await page.close();
    await engines?.close();
  }
}

interface PageGlobals {
  document: { fonts: { load(font: string): Promise<unknown> } };
  mermaid: {
    initialize(config: Record<string, unknown>): void;
    render(id: string, text: string): Promise<{ svg: string }>;
  };
  mdrFillProbe(svg: string): string;
  mdrTouch?: (svg: string) => string;
  mdrTouchProbe?: (svg: string) => string;
}

/**
 * One-line summary of a Mermaid error. Parse errors span several lines ("Parse error on line N:",
 * a code excerpt, a caret, "Expecting ..."); the line number counts from the diagram, not the
 * file, so the "Expecting ..." line is the useful part.
 */
function summarize(message: string): string {
  const lines = message
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const expecting = lines.find((l) => l.startsWith("Expecting"));
  return expecting ?? lines[0] ?? "unknown error";
}

/**
 * Replace the Mermaid placeholders in `html` with rendered SVGs, or with a visible error box.
 * Returns the new HTML and one error diagnostic per failed diagram.
 */
export function fillMermaid(
  html: string,
  nonce: string,
  blocks: MermaidBlock[],
  results: DiagramResult[],
): { html: string; diagnostics: Diagnostic[] } {
  const diagnostics: Diagnostic[] = [];
  blocks.forEach((block, i) => {
    const result = results[i] ?? { error: "diagram was not rendered" };
    let replacement: string;
    if ("svg" in result) {
      replacement = result.svg;
    } else {
      const message = result.error.trim();
      diagnostics.push({
        severity: "error",
        message: `Mermaid: ${summarize(message)}`,
        line: block.line,
      });
      replacement = `<pre class="mermaid-error"><strong>Mermaid error</strong>\n${escapeHtml(message)}\n\n${escapeHtml(block.source)}</pre>`;
    }
    html = html.replace(mermaidPlaceholder(nonce, i), () => replacement);
  });
  return { html, diagnostics };
}
