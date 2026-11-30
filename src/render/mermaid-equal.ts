/**
 * Boxes of one size in the smart layout (docs/ESPECIFICACION_MERMAID_LAYOUT.md, §5.5): every
 * rectangle of a flowchart as wide as the widest, and the rectangles of a row as tall as the
 * tallest. It was the author's most repeated comment in the third blind gallery.
 *
 * Mermaid sizes a box from its label, so the label is what grows: each box gets a class of its
 * own (`class A mdrSize0`) and a rule that gives its label a minimum size. The rule goes to
 * Mermaid as `themeCSS`, so it applies while Mermaid measures (in classic and in the smart
 * engines alike) and stays in the SVG, where the label keeps its place in the box.
 *
 * The sizes come from a drawing of the same diagram: widths from any drawing, rows (for the
 * heights) from the drawing being equalised, as its engine laid it out.
 */
import type { Page } from "puppeteer-core";

/** A rectangle of a drawing, with its label: centre and sizes in the drawing's user space. */
export interface Box {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  labelWidth: number;
  labelHeight: number;
}

/** Smallest label size wanted for each box, by node id. */
export type Sizing = Record<string, { width?: number; height?: number }>;

/**
 * Runs in the page (installed as `mdrReadBoxes`): the rectangles of a rendered flowchart that
 * have a label, found by their `flowchart-<id>-<n>` ids as in MEASURE_DRAWING. Other shapes
 * (decisions, circles…) size themselves from their label in other ways and are left as they are.
 */
export const READ_BOXES = `(svgText) => {
  const host = document.createElement("div");
  document.body.appendChild(host);
  try {
    host.innerHTML = svgText;
    const svg = host.querySelector("svg");
    const rootInv = svg.getCTM().inverse();
    const out = [];
    for (const g of svg.querySelectorAll("g.node")) {
      const m = /flowchart-(.+)-\\d+$/.exec(g.id || "");
      const rect = g.querySelector(":scope > rect.label-container");
      const label = g.querySelector(":scope > g.label foreignObject");
      if (!m || !rect || !label || !label.textContent.trim()) continue;
      const at = rootInv.multiply(g.getCTM());
      out.push({ id: m[1], x: at.e, y: at.f,
        width: +rect.getAttribute("width"), height: +rect.getAttribute("height"),
        labelWidth: +label.getAttribute("width"), labelHeight: +label.getAttribute("height") });
    }
    return out;
  } finally {
    host.remove();
  }
}`;

/** Boxes closer than this (px) count as equal, and centres this close as one row. */
const SAME = 1;

/**
 * Which boxes share a width, from the widest to the narrowest choice: all the rectangles; those
 * in a line with each other (same centre height or same centre position across); those in a
 * row (same centre height); or none (only the heights of each row are equalled). The next is
 * tried when one costs too much print.
 */
export const WIDTH_SCOPES = ["all", "lines", "rows", "none"] as const;
export type WidthScope = (typeof WIDTH_SCOPES)[number];

/** Boxes grouped by a centre coordinate. */
function lines(boxes: Box[], at: (b: Box) => number): Box[][] {
  const out: Box[][] = [];
  for (const b of [...boxes].sort((a, b) => at(a) - at(b))) {
    const line = out.at(-1);
    if (line && Math.abs(at(b) - at(line[0]!)) < SAME) line.push(b);
    else out.push([b]);
  }
  return out.filter((l) => l.length > 1);
}

/** The largest value of `size` among the boxes that share a group with each box. */
function targets(groups: Box[][], size: (b: Box) => number): Map<string, number> {
  const out = new Map<string, number>();
  for (const group of groups) {
    const most = Math.max(...group.map(size));
    for (const b of group) out.set(b.id, Math.max(out.get(b.id) ?? 0, most));
  }
  return out;
}

/**
 * Label minimums that make each box as wide as the widest it shares `scope` with. A label never
 * asks for more than `cap`, the width Mermaid wraps labels at: a wider one would overflow.
 */
export function equalWidths(boxes: Box[], cap: number, scope: WidthScope = "all"): Sizing {
  if (scope === "none") return {};
  const groups =
    scope === "all"
      ? [boxes]
      : [...lines(boxes, (b) => b.y), ...(scope === "lines" ? lines(boxes, (b) => b.x) : [])];
  const target = targets(
    groups.filter((g) => g.length > 1),
    (b) => b.width,
  );
  const out: Sizing = {};
  for (const b of boxes) {
    const most = target.get(b.id);
    if (most === undefined || b.width >= most - SAME) continue;
    const width = Math.min(cap, b.labelWidth + most - b.width);
    if (width > b.labelWidth + SAME / 2) out[b.id] = { width };
  }
  return out;
}

/** Label minimums that make the boxes of each row (same centre height) as tall as the tallest. */
export function equalHeights(boxes: Box[]): Sizing {
  const target = targets(
    lines(boxes, (b) => b.y),
    (b) => b.height,
  );
  const out: Sizing = {};
  for (const b of boxes) {
    const most = target.get(b.id);
    if (most !== undefined && b.height < most - SAME)
      out[b.id] = { height: b.labelHeight + most - b.height };
  }
  return out;
}

/** Both minimums of each box. */
export function mergeSizing(a: Sizing, b: Sizing): Sizing {
  const out: Sizing = { ...a };
  for (const [id, s] of Object.entries(b)) out[id] = { ...out[id], ...s };
  return out;
}

/** CSS class names are made of these; a node id with other characters is left as it is. */
const PLAIN_ID = /^[\w-]+$/;

/**
 * The source with a class for each sized box, and the CSS that gives those labels their
 * minimum size (to append to themeCSS). The label is centred in the size it is given.
 */
export function sizedDiagram(source: string, sizing: Sizing): { source: string; css: string } {
  const lines: string[] = [];
  const rules: string[] = [];
  Object.entries(sizing)
    .filter(([id]) => PLAIN_ID.test(id))
    .forEach(([id, s], i) => {
      const name = `mdrSize${i}`;
      lines.push(`class ${id} ${name}`);
      const min = [
        s.width === undefined ? "" : `min-width:${round(s.width)}px;`,
        s.height === undefined ? "" : `min-height:${round(s.height)}px;`,
      ].join("");
      rules.push(
        `.node.${name} .nodeLabel{display:inline-flex;align-items:center;justify-content:center;${min}}`,
      );
    });
  if (!lines.length) return { source, css: "" };
  return { source: `${source.replace(/\s*$/, "")}\n${lines.join("\n")}\n`, css: rules.join("") };
}

const round = (v: number) => Math.round(v * 100) / 100;

/** Read the rectangles of a drawing in a page where READ_BOXES is installed. */
export async function readBoxes(page: Page, svg: string): Promise<Box[]> {
  return page.evaluate(
    (svg: string) =>
      (globalThis as unknown as { mdrReadBoxes(svg: string): Box[] }).mdrReadBoxes(svg),
    svg,
  );
}

/**
 * Draw a diagram again with boxes of one size: first the widths, then, on that drawing, the
 * heights of each row. `draw` draws the source with extra CSS (undefined when it could not).
 * Undefined when the boxes are already equal, or a drawing failed.
 */
export async function equalizeBoxes(
  page: Page,
  source: string,
  svg: string,
  cap: number,
  draw: (source: string, css: string) => Promise<string | undefined>,
  scope: WidthScope = "all",
  first?: Box[],
): Promise<{ svg: string; sizing: Sizing } | undefined> {
  first ??= await readBoxes(page, svg);
  let sizing = equalWidths(first, cap, scope);
  let drawn = svg;
  if (Object.keys(sizing).length) {
    const sized = sizedDiagram(source, sizing);
    const next = await draw(sized.source, sized.css);
    if (!next) return undefined;
    drawn = next;
  }
  const rows = equalHeights(drawn === svg ? first : await readBoxes(page, drawn));
  if (Object.keys(rows).length) {
    sizing = mergeSizing(sizing, rows);
    const sized = sizedDiagram(source, sizing);
    const next = await draw(sized.source, sized.css);
    if (!next) return undefined;
    drawn = next;
  }
  return drawn === svg ? undefined : { svg: drawn, sizing };
}
