/**
 * The serpentine engine (§5.1 of docs/ESPECIFICACION_MERMAID_LAYOUT.md): a long chain folded
 * into rows, for chains of 8 steps or more (the analyser decides).
 *
 * - Every row reads left to right, whatever direction the chain was written in (author's
 *   decision, §5.4).
 * - A side leaf (a step's error exit or a note-like output) goes under its step.
 * - The edge to the next row is a carriage return: it leaves the row's last step to the right,
 *   goes down beside the row, back left through the gap under it (below any leaf), and down
 *   into the first step of the next row.
 * - The number of columns is the one that prints largest, then shortest: folding must not
 *   shrink the text when it can help it.
 * - The gap between two columns holds the label of an edge between neighbours of a row, with a
 *   stretch of arrow on each side.
 * - A label on a stretch that another edge shares (the carriage returns of a row, an edge that
 *   joins them) goes to the end of that stretch that is its edge's own: over the drop into its
 *   step, or under the step it leaves.
 *
 * Anything that is not the spine or one of its leaves (a sidecar, a longer branch) does not fit
 * here: the engine returns a reason and the layered engine draws the diagram.
 */
import type { AnalyzedGraph } from "../analyze.js";
import type { LayoutPlan, PlannedEdge, Point } from "../types.js";
import type { Room } from "./provisional.js";

/** Gap between columns, and between rows (where the carriage return runs). */
export const SERPENTINE_GAP = 56;
/** Gap between a step and the leaf under it, at the least (a label on that edge widens it). */
export const LEAF_GAP = 32;
/** Arrow left visible on each side of a label between two steps of a row. */
const LABEL_ARROW = 28;

interface Box extends Point {
  w: number;
  h: number;
}

export function planSerpentine(
  a: AnalyzedGraph,
  room: Room,
  labelShift: number,
): LayoutPlan | { fallback: string } {
  const g = a.graph;
  const spine = a.spine;
  if (spine.length < 2) return { fallback: "no spine to fold" };
  const onSpine = new Set(spine);
  const visible = g.edges.filter((e) => e.pattern !== "invisible");
  // Each step's leaf: a node off the spine that only this step reaches.
  const leafOf = new Map<string, string>();
  for (const e of visible) {
    if (!onSpine.has(e.from) || onSpine.has(e.to)) continue;
    if (leafOf.has(e.from) || [...leafOf.values()].includes(e.to))
      return { fallback: "a step with more than one branch" };
    leafOf.set(e.from, e.to);
  }
  const placedIds = new Set([...spine, ...leafOf.values()]);
  if (g.nodes.some((n) => !placedIds.has(n.id)))
    return { fallback: "nodes off the spine and its leaves" };
  const node = new Map(g.nodes.map((n) => [n.id, n]));
  /** Gap under a step for its leaf: room for the edge's label, clear of both boxes. */
  const leafGap = (step: string) => {
    const e = visible.find((x) => x.from === step && x.to === leafOf.get(step));
    return Math.max(LEAF_GAP, e?.label ? e.labelHeight + 28 : 0);
  };
  const colW = Math.max(...[...placedIds].map((id) => node.get(id)!.width));

  /** Row blocks for a number of columns: steps' height, and leaves' room under them. */
  const rowsFor = (cols: number) => {
    const rows: { ids: string[]; stepH: number; leafH: number }[] = [];
    for (let i = 0; i < spine.length; i += cols) {
      const ids = spine.slice(i, i + cols);
      rows.push({
        ids,
        stepH: Math.max(...ids.map((id) => node.get(id)!.height)),
        leafH: Math.max(
          0,
          ...ids
            .filter((id) => leafOf.has(id))
            .map((id) => leafGap(id) + node.get(leafOf.get(id)!)!.height),
        ),
      });
    }
    return rows;
  };

  const position = new Map(spine.map((id, i) => [id, i]));
  /** Gap after each column but the last: room for the labels between neighbours of a row. */
  const gapsFor = (cols: number) => {
    const gaps = Array.from({ length: cols - 1 }, () => SERPENTINE_GAP);
    for (const e of visible) {
      const i = position.get(e.from);
      const j = position.get(e.to);
      if (!e.label || i === undefined || j === undefined) continue;
      if (Math.floor(i / cols) !== Math.floor(j / cols) || Math.abs(i - j) !== 1) continue;
      const c = Math.min(i, j) % cols;
      gaps[c] = Math.max(gaps[c]!, e.labelWidth + 2 * LABEL_ARROW);
    }
    return gaps;
  };

  let best: { cols: number; scale: number; printed: number } | undefined;
  for (let cols = 2; cols <= Math.min(5, spine.length - 1); cols++) {
    const rows = rowsFor(cols);
    const height =
      rows.reduce((s, r) => s + r.stepH + r.leafH, 0) + (rows.length - 1) * SERPENTINE_GAP;
    // The return runs beside the last column.
    const width = cols * colW + gapsFor(cols).reduce((s, g) => s + g, 0) + SERPENTINE_GAP;
    const scale = Math.min(1, room.width / width, room.height / height);
    const printed = height * scale;
    if (!best || scale > best.scale + 1e-9 || (scale > best.scale - 1e-9 && printed < best.printed))
      best = { cols, scale, printed };
  }
  const cols = best!.cols;
  const rows = rowsFor(cols);
  const gaps = gapsFor(cols);
  /** Centre of each column. */
  const colX = gaps.reduce((xs, g) => [...xs, xs.at(-1)! + colW + g], [colW / 2]);

  const boxes = new Map<string, Box>();
  const rowBottom: number[] = [];
  let y = 0;
  rows.forEach((r, i) => {
    r.ids.forEach((id, c) => {
      const n = node.get(id)!;
      const x = colX[c]!;
      boxes.set(id, { x, y: y + r.stepH / 2, w: n.width, h: n.height });
      const leaf = leafOf.get(id);
      if (leaf) {
        const l = node.get(leaf)!;
        boxes.set(leaf, {
          x,
          y: y + r.stepH + leafGap(id) + l.height / 2,
          w: l.width,
          h: l.height,
        });
      }
    });
    y += r.stepH + r.leafH;
    rowBottom[i] = y;
    y += SERPENTINE_GAP;
  });
  const rowOf = new Map(spine.map((id, i) => [id, Math.floor(i / cols)]));
  const rightEdge = colX[cols - 1]! + colW / 2;

  const edges: Record<string, PlannedEdge> = {};
  const extra: Point[] = [];
  const paths = new Map<string, Point[]>();
  for (const e of g.edges) {
    const p = boxes.get(e.from)!;
    const q = boxes.get(e.to)!;
    let points: Point[];
    const rp = rowOf.get(e.from);
    const rq = rowOf.get(e.to);
    if (rp !== undefined && rq !== undefined && rq === rp + 1 && e.from === rows[rp]!.ids.at(-1)) {
      // Carriage return: right of the row, down beside it, left under it, down into the next.
      const side = rightEdge + SERPENTINE_GAP / 2;
      const channel = rowBottom[rp]! + SERPENTINE_GAP / 2;
      points = [p, { x: side, y: p.y }, { x: side, y: channel }, { x: q.x, y: channel }, q];
    } else if (Math.abs(p.x - q.x) < 1 || Math.abs(p.y - q.y) < 1) {
      points = [p, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, q];
    } else {
      const m = (p.y + q.y) / 2;
      points = [p, { x: p.x, y: m }, { x: q.x, y: m }, q];
    }
    paths.set(e.id, points);
    extra.push(...points);
  }
  for (const e of g.edges) {
    const points = paths.get(e.id)!;
    const k = Math.floor((points.length - 1) / 2);
    let label =
      points.length === 3
        ? points[1]!
        : { x: (points[k]!.x + points[k + 1]!.x) / 2, y: (points[k]!.y + points[k + 1]!.y) / 2 };
    if (e.label && points.length > 3) {
      const own = ownEnd(points[k]!, points[k + 1]!, e.id, paths);
      if (own) label = own;
    }
    edges[e.id] = {
      points: points.map((pt) => ({ x: pt.x, y: pt.y })),
      curve: "rounded",
      ...(e.label ? { label: { x: label.x, y: label.y } } : {}),
    };
  }

  const all = [...boxes.values()];
  const xs = [...all.flatMap((b) => [b.x - b.w / 2, b.x + b.w / 2]), ...extra.map((p) => p.x)];
  const ys = [...all.flatMap((b) => [b.y - b.h / 2, b.y + b.h / 2]), ...extra.map((p) => p.y)];
  return {
    engine: `serpentine ${cols}×${rows.length}`,
    nodes: Object.fromEntries([...boxes].map(([id, b]) => [id, { x: b.x, y: b.y }])),
    clusters: {},
    edges,
    labelShift,
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  };
}

const near = (a: number, b: number) => Math.abs(a - b) < 1;

/**
 * Where a label goes when another edge runs along the same horizontal stretch (a to b), so the
 * label would sit on both: the end of the stretch where its own edge turns and no other does
 * (the drop into its step, or the step it leaves), the target's end first. Undefined when the
 * stretch is its own, or both ends are shared.
 */
function ownEnd(a: Point, b: Point, id: string, paths: Map<string, Point[]>): Point | undefined {
  if (!near(a.y, b.y)) return undefined;
  const others = [...paths].filter(([other]) => other !== id).map(([, pts]) => pts);
  const [lo, hi] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
  const shared = others.some((pts) =>
    pts.slice(1).some((q, i) => {
      const p = pts[i]!;
      return (
        near(p.y, a.y) &&
        near(q.y, a.y) &&
        Math.min(hi, Math.max(p.x, q.x)) - Math.max(lo, Math.min(p.x, q.x)) > 1
      );
    }),
  );
  if (!shared) return undefined;
  const turnsAt = (end: Point) =>
    others.some((pts) => pts.some((p) => near(p.x, end.x) && near(p.y, end.y)));
  return [b, a].find((end) => !turnsAt(end));
}
