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
  finishDiagram,
  MERMAID_THEME_CSS,
  SUBGRAPH_TITLE_MARGIN,
} from "./mermaid-style.js";
import { escapeHtml } from "../html.js";
import { composeDiagram, parseDirectives, REGISTER_LAYOUTS } from "./mermaid-compose/index.js";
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
      /** Printed scale and height (CSS px) of classic and of the smart drawing. */
      baseScale: number;
      scale: number;
      baseHeight: number;
      height: number;
    }
  | { used: false; reason: string };

/**
 * Until the choice of step 7.7 exists, a smart drawing replaces classic only when it prints at
 * least as large and saves more than this share of the page height (or of classic's height,
 * without pages), unless the author asked for it with `%% @layout: smart` or `%% @archetype:`.
 */
export const SMART_SAVING = 0.05;

/**
 * A drawing by an archetype's own engine (serpentine, flywheel…) follows the first steps of the
 * calibrated rule instead (§5.3): it may print smaller, down to this scale, when it saves more
 * than SMART_SAVING. The author chose such drawings in the blind gallery.
 */
export const SMART_MIN_SCALE = 0.5;

export interface MermaidRenderOptions {
  theme?: MermaidTheme;
  /** Width of the text column, so diagrams are laid out at their printed size. */
  widthPx?: number;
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
    if (smart) await page.evaluate(REGISTER_LAYOUTS);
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

/** The Mermaid configuration of a diagram; classic and smart draw with the same one. */
export function mermaidConfig(
  theme: MermaidTheme,
  font: TextFont,
  fontPx: number,
  wrap: number | undefined,
  themeVariables: Record<string, string | boolean> = {},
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
    themeCSS: MERMAID_THEME_CSS,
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

  const page = await openMermaidPage(session, { font, widthPx, smart: options.layout === "smart" });
  try {
    const render = (source: string, id: string, wrap: number | undefined) =>
      page
        .evaluate(
          async (source: string, id: string, config: Record<string, unknown>) => {
            const { mermaid, mdrFillProbe } = globalThis as unknown as PageGlobals;
            // Each render sets the whole configuration, so one layout never leaks into the next.
            mermaid.initialize(config);
            try {
              const { svg } = await mermaid.render(id, source);
              // Note each shape's computed colour for finishDiagram (render/mermaid-style.ts).
              return { svg: mdrFillProbe(svg) };
            } catch (error) {
              return { error: String((error as Error)?.message ?? error) };
            }
          },
          source,
          id,
          mermaidConfig(theme, font, fontPx, wrap, options.themeVariables),
        )
        .then((result: { svg: string } | { error: string }) =>
          // The finish keeps each diagram's size, so autofit measures it the same.
          "svg" in result ? { svg: finishDiagram(result.svg) } : result,
        );

    /**
     * The smart drawing of a flowchart instead of its classic one, when the layout is smart and
     * the smart drawing is better (SMART_SAVING) or asked for; else classic, with the reason.
     */
    const smartOr = async (
      classic: { svg: string; scale?: number; layout?: DiagramLayout },
      block: MermaidBlock,
      id: string,
      fit: Fit,
      wrap: number | undefined,
    ): Promise<DiagramResult> => {
      if (options.layout !== "smart" || !flowchartHeader(block.source)) return classic;
      const hints = parseDirectives(block.source);
      const keep = (reason: string): DiagramResult => ({
        ...classic,
        smart: { used: false, reason },
      });
      if (hints.layout === "classic") return keep("%% @layout: classic");
      const forced = hints.layout === "smart" || hints.archetype !== undefined;
      if (authorConfigured(block.source) && !forced) return keep("configured by the author");
      const config = mermaidConfig(theme, font, fontPx, wrap, options.themeVariables);
      const labelShift = (SUBGRAPH_TITLE_MARGIN.top + SUBGRAPH_TITLE_MARGIN.bottom) / 2;
      const composed = await composeDiagram(
        page,
        block.source,
        `${id}-smart`,
        config,
        fit,
        labelShift,
        hints,
        flip,
      );
      if ("fallback" in composed) return keep(composed.fallback);
      const smart = candidate(composed.svg, wrap, false, fit);
      const base = candidate(classic.svg, wrap, false, fit);
      if (!smart || !base) return keep("could not measure the drawings");
      const printed = (c: Candidate) => Math.round(c.height * c.scale);
      const saving = SMART_SAVING * (Number.isFinite(fit.height) ? fit.height : printed(base));
      const shorter = printed(smart) < printed(base) - saving;
      const better = composed.archetypal
        ? smart.scale >= SMART_MIN_SCALE && shorter
        : smart.scale >= base.scale - 1e-9 && shorter;
      const numbers = `scale ${base.scale.toFixed(2)} → ${smart.scale.toFixed(2)}, height ${printed(base)} → ${printed(smart)} px`;
      if (!better && !forced) return keep(`${composed.engine} prints no better: ${numbers}`);
      return {
        svg: composed.svg,
        scale: smart.scale,
        smart: {
          used: true,
          engine: composed.engine,
          baseScale: base.scale,
          scale: smart.scale,
          baseHeight: printed(base),
          height: printed(smart),
        },
      };
    };

    const results: DiagramResult[] = [];
    for (const [i, block] of blocks.entries()) {
      const id = `mermaid-${i + 1}`;
      const fit: Fit = {
        width: widthPx,
        height: block.afterHeading ? pageHeightPx - HEADING_ALLOWANCE_EM * fontPx : pageHeightPx,
      };
      const written = await render(block.source, id, undefined);
      if ("error" in written) {
        results.push(written);
        continue;
      }
      const base = candidate(written.svg, undefined, false, fit);
      const header = flowchartHeader(block.source);
      if (!autofit || !base || !header || authorConfigured(block.source)) {
        results.push(
          await smartOr({ svg: written.svg, scale: base?.scale }, block, id, fit, undefined),
        );
        continue;
      }

      let tried = 1;
      const candidates: Candidate[] = [base];
      const tryWraps = async (source: string, flipped: boolean) => {
        let previous = flipped ? undefined : base;
        for (const wrap of WRAPPING_WIDTHS) {
          if (!flipped && wrap === undefined) continue; // that is `base`
          const rendered = await render(source, `${id}-${tried}`, wrap);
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
      results.push(await smartOr(classic, block, id, fit, chosen.wrap));
    }
    return results;
  } finally {
    await page.close();
  }
}

interface PageGlobals {
  document: { fonts: { load(font: string): Promise<unknown> } };
  mermaid: {
    initialize(config: Record<string, unknown>): void;
    render(id: string, text: string): Promise<{ svg: string }>;
  };
  mdrFillProbe(svg: string): string;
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
