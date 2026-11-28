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
        return { svg: g.mdrFillProbe(svg), placed: g.mdrPlaced };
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
      engine: string;
      /**
       * True when the archetype's own engine drew it; false when another engine stood in for
       * it (the layered one, when the archetype's engine could not draw the graph).
       */
      archetypal: boolean;
    }
  | { fallback: string };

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
  const special = measured.clusters.length
    ? planBento(measured, room, labelShift)
    : archetypePlan(analysed, room, labelShift);
  if (special && "fallback" in special && measured.clusters.length) return special;
  const plan =
    special && !("fallback" in special)
      ? special
      : await layeredPlan(analysed, room, labelShift, flip);
  if ("fallback" in plan) return plan;
  const drawn = await place(page, source, id, config, plan);
  if ("error" in drawn) return { fallback: `could not draw (${drawn.error})` };
  const own = plan.engine.startsWith(analysed.archetype);
  const engine = own
    ? plan.engine
    : plan.engine.startsWith("bento")
      ? `${plan.engine} for the subgraphs of a ${analysed.archetype} diagram`
      : `${plan.engine} for a ${analysed.archetype} diagram (${
          special && "fallback" in special ? special.fallback : "its engine did not draw it"
        })`;
  return { svg: finishDiagram(drawn.svg), engine, archetypal: own };
}
