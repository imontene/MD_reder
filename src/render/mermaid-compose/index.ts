/**
 * The compositional ("smart") layout of flowcharts, docs/ESPECIFICACION_MERMAID_LAYOUT.md:
 * Mermaid measures the diagram in its page (mdr-measure), an engine in Node plans the positions,
 * and Mermaid draws them (mdr-place). Anything this cannot place, or any error, returns a reason
 * instead of a drawing, and the diagram is drawn with classic.
 */
import type { Page } from "puppeteer-core";
import type { MermaidFlip } from "../../options.js";
import { finishDiagram } from "../mermaid-style.js";
import { planBento } from "./engines/bento.js";
import { planFlywheel } from "./engines/flywheel.js";
import { planHub } from "./engines/hub.js";
import { planLayered } from "./engines/layered.js";
import { planSerpentine } from "./engines/serpentine.js";
import { planProvisional, type Room } from "./engines/provisional.js";
import { analyze, type AnalyzedGraph } from "./analyze.js";
import { parseDirectives, type Directives } from "./directives.js";
import { MEASURE_LAYOUT_NAME, PLACE_LAYOUT_NAME } from "./page-layouts.js";
import type { LayoutPlan, MeasuredGraph, PlacedSizes } from "./types.js";

export { REGISTER_LAYOUTS } from "./page-layouts.js";
export { parseDirectives, type Directives } from "./directives.js";
export { analyze, type AnalyzedGraph } from "./analyze.js";
export type { LayoutPlan, MeasuredGraph, PlacedSizes } from "./types.js";

/** Larger diagrams are drawn with classic (§4.2; adjustable with bench:mermaid). */
export const MAX_NODES = 60;

interface PageGlobals {
  mermaid: {
    initialize(config: Record<string, unknown>): void;
    render(id: string, text: string): Promise<{ svg: string }>;
  };
  mdrFillProbe(svg: string): string;
  mdrEqualFrames?: (svg: string) => string;
  mdrRetouch?: (svg: string) => string;
  mdrPlan?: LayoutPlan;
  mdrMeasured?: MeasuredGraph;
  mdrPlaced?: PlacedSizes;
}

/** Why a measured graph is left to classic, or undefined when it can be placed (§4.2). */
export function unsupported(g: MeasuredGraph): string | undefined {
  if (g.nodes.length > MAX_NODES) return `more than ${MAX_NODES} nodes`;
  const clusters = new Map(g.clusters.map((c) => [c.id, c]));
  const depth = (id: string | undefined, seen = 0): number =>
    id && seen < 32 ? 1 + depth(clusters.get(id)?.parentId, seen + 1) : 0;
  if (g.clusters.some((c) => depth(c.id) > 2)) return "subgraphs nested more than two levels";
  const ids = new Set([...g.nodes.map((n) => n.id), ...g.clusters.map((c) => c.id)]);
  for (const e of g.edges) {
    if (!ids.has(e.from) || !ids.has(e.to)) return `edge ${e.id} to an unknown node`;
    if (e.from === e.to) return "an edge from a node to itself";
    if (clusters.get(e.from)?.parentId || clusters.get(e.to)?.parentId)
      return "an edge to a nested subgraph";
  }
  return undefined;
}

/** True when the page handed back a graph with the expected shape (§9: Mermaid may change). */
export function wellFormed(g: unknown): g is MeasuredGraph {
  const m = g as MeasuredGraph | undefined;
  const finite = (v: unknown) => typeof v === "number" && Number.isFinite(v);
  return (
    !!m &&
    typeof m.direction === "string" &&
    Array.isArray(m.nodes) &&
    Array.isArray(m.edges) &&
    Array.isArray(m.clusters) &&
    m.nodes.length > 0 &&
    m.nodes.every((n) => typeof n.id === "string" && finite(n.width) && finite(n.height)) &&
    m.edges.every(
      (e) => typeof e.id === "string" && typeof e.from === "string" && typeof e.to === "string",
    ) &&
    m.clusters.every(
      (c) => typeof c.id === "string" && finite(c.titleWidth) && finite(c.titleHeight),
    )
  );
}

/** Measure a diagram with mdr-measure: the size Mermaid gives each node, title and label. */
export async function measure(
  page: Page,
  source: string,
  id: string,
  config: Record<string, unknown>,
): Promise<MeasuredGraph | { error: string }> {
  return page.evaluate(
    async (source: string, id: string, config: Record<string, unknown>) => {
      const g = globalThis as unknown as PageGlobals;
      g.mdrMeasured = undefined;
      g.mermaid.initialize(config);
      try {
        await g.mermaid.render(id, source);
        return g.mdrMeasured ?? { error: "nothing measured" };
      } catch (error) {
        return { error: String((error as Error)?.message ?? error) };
      }
    },
    source,
    id,
    { ...config, layout: MEASURE_LAYOUT_NAME },
  );
}

/** Draw a diagram with mdr-place at the positions of `plan`; the SVG comes through FILL_PROBE. */
export async function place(
  page: Page,
  source: string,
  id: string,
  config: Record<string, unknown>,
  plan: LayoutPlan,
): Promise<{ svg: string; placed: PlacedSizes } | { error: string }> {
  return page.evaluate(
    async (source: string, id: string, config: Record<string, unknown>, plan: LayoutPlan) => {
      const g = globalThis as unknown as PageGlobals;
      g.mdrPlan = plan;
      g.mdrPlaced = undefined;
      g.mermaid.initialize(config);
      try {
        const { svg } = await g.mermaid.render(id, source);
        if (!g.mdrPlaced) return { error: "nothing placed" };
        // Sibling subgraphs read as one block (render/mermaid-frames.ts).
        const touched = g.mdrRetouch ? g.mdrRetouch(svg) : svg;
        const framed = g.mdrEqualFrames ? g.mdrEqualFrames(touched) : touched;
        return { svg: g.mdrFillProbe(framed), placed: g.mdrPlaced };
      } catch (error) {
        return { error: String((error as Error)?.message ?? error) };
      } finally {
        g.mdrPlan = undefined;
      }
    },
    source,
    id,
    { ...config, layout: PLACE_LAYOUT_NAME },
    plan,
  );
}

/**
 * The plan of the archetype's own engine (flywheel, serpentine, hub), or why it could not draw
 * the graph; undefined for a layered archetype, which the layered engine draws anyway.
 */
function archetypePlan(
  a: AnalyzedGraph,
  room: Room,
  labelShift: number,
): LayoutPlan | { fallback: string } | undefined {
  if (a.archetype === "flywheel")
    return a.ring ? planFlywheel(a, room, labelShift) : { fallback: "no ring" };
  if (a.archetype === "serpentine") return planSerpentine(a, room, labelShift);
  if (a.archetype === "hub") return a.hub ? planHub(a, room, labelShift) : { fallback: "no hub" };
  return undefined;
}

/**
 * The layered engine (ELK), for a layered archetype or standing in for an engine that could not
 * draw the graph; the provisional engine only when ELK itself fails.
 */
async function layeredPlan(
  a: AnalyzedGraph,
  room: Room,
  labelShift: number,
  flip: MermaidFlip,
): Promise<LayoutPlan | { fallback: string }> {
  try {
    return await planLayered(a, room, labelShift, flip);
  } catch {
    return planProvisional(a.graph, room, labelShift);
  }
}

export type Composed =
  | {
      svg: string;
      /** Engine that drew it, and the archetype it stood in for when it is another one. */
      engine: string;
    }
  | { fallback: string };

/**
 * A serpentine or a hub is used only when the diagram, laid out in layers as written, prints
 * below this scale (the threshold at which classic tries the other axis, FLIP_BELOW).
 */
export const FITS_AS_WRITTEN = 0.75;

/** Print scale of a plan in the room. */
const printScale = (plan: LayoutPlan, room: Room) =>
  Math.min(1, room.width / plan.width, room.height / plan.height);

/** True when `a` prints larger than `b`, or as large and shorter. */
const better = (a: LayoutPlan, b: LayoutPlan, room: Room) => {
  const [sa, sb] = [printScale(a, room), printScale(b, room)];
  return sa > sb + 1e-9 || (sa > sb - 1e-9 && a.height * sa < b.height * sb);
};

/**
 * The ring with its labels measured at Mermaid's own wrapping width, in two or three lines,
 * instead of the wider one autofit chose for classic: narrower boxes make a smaller ring, and
 * larger text (§5.1). Undefined when the configuration has no wrapping width of its own, or
 * the graph measured this way is no longer a ring.
 */
async function ringWithNarrowLabels(
  page: Page,
  source: string,
  id: string,
  config: Record<string, unknown>,
  room: Room,
  labelShift: number,
  hints: Directives,
): Promise<{ plan: LayoutPlan; config: Record<string, unknown> } | undefined> {
  const flowchart = config.flowchart as Record<string, unknown> | undefined;
  if (flowchart?.wrappingWidth === undefined) return undefined;
  const rest = { ...flowchart };
  delete rest.wrappingWidth;
  const narrow = { ...config, flowchart: rest };
  const measured = await measure(page, source, `${id}-measure-ring`, narrow);
  if ("error" in measured || !wellFormed(measured) || unsupported(measured)) return undefined;
  const analysed = analyze(measured, hints);
  if (analysed.archetype !== "flywheel" || !analysed.ring) return undefined;
  const plan = planFlywheel(analysed, room, labelShift);
  return "fallback" in plan ? undefined : { plan, config: narrow };
}

/**
 * Lay out one flowchart with the smart pipeline. The page must already hold Mermaid, FILL_PROBE
 * and REGISTER_LAYOUTS. `config` is the configuration classic uses for this diagram.
 */
export async function composeDiagram(
  page: Page,
  source: string,
  id: string,
  config: Record<string, unknown>,
  room: Room,
  labelShift: number,
  hints: Directives = parseDirectives(source),
  flip: MermaidFlip = "auto",
): Promise<Composed> {
  const measured = await measure(page, source, `${id}-measure`, config);
  if ("error" in measured) return { fallback: `could not measure (${measured.error})` };
  if (!wellFormed(measured)) return { fallback: "unexpected data from Mermaid" };
  const reason = unsupported(measured);
  if (reason) return { fallback: reason };
  const analysed = analyze(measured, hints);
  // Subgraphs always go to the bento engine, whatever the archetype: it is the one that
  // knows how to draw them.
  // The serpentine and the hub rearrange the flow the author wrote: only when the diagram, as
  // written, would print too small. The author describes such diagrams as one column or row,
  // or as a tree, when they fit (§2.7 of docs/IDEACION_IA_ESTRUCTURA_Y_OPTIMIZADOR.md).
  let asWritten: LayoutPlan | undefined;
  if ((analysed.archetype === "serpentine" || analysed.archetype === "hub") && !hints.archetype) {
    const written = await layeredPlan(analysed, room, labelShift, "never");
    if (!("fallback" in written) && printScale(written, room) >= FITS_AS_WRITTEN - 1e-9)
      asWritten = written;
  }
  const special = measured.clusters.length
    ? planBento(measured, room, labelShift)
    : asWritten
      ? undefined
      : archetypePlan(analysed, room, labelShift);
  if (special && "fallback" in special && measured.clusters.length) return special;
  let plan =
    special && !("fallback" in special)
      ? special
      : (asWritten ?? (await layeredPlan(analysed, room, labelShift, flip)));
  if ("fallback" in plan) return plan;
  let drawWith = config;
  if (plan.engine.startsWith("flywheel")) {
    const narrow = await ringWithNarrowLabels(page, source, id, config, room, labelShift, hints);
    if (narrow && better(narrow.plan, plan, room)) ({ plan, config: drawWith } = narrow);
  }
  const drawn = await place(page, source, id, drawWith, plan);
  if ("error" in drawn) return { fallback: `could not draw (${drawn.error})` };
  const own = plan.engine.startsWith(analysed.archetype);
  const engine = own
    ? plan.engine
    : plan.engine.startsWith("bento")
      ? `${plan.engine} for the subgraphs of a ${analysed.archetype} diagram`
      : `${plan.engine} for a ${analysed.archetype} diagram (${
          asWritten
            ? "it fits as written"
            : special && "fallback" in special
              ? special.fallback
              : "its engine did not draw it"
        })`;
  return { svg: finishDiagram(drawn.svg), engine };
}
