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

  let best: { cols: number; scale: number; printed: number } | undefined;
  for (let cols = 2; cols <= Math.min(5, spine.length - 1); cols++) {
    const rows = rowsFor(cols);
    const height =
      rows.reduce((s, r) => s + r.stepH + r.leafH, 0) + (rows.length - 1) * SERPENTINE_GAP;
    const width = cols * colW + cols * SERPENTINE_GAP; // the return runs beside the last column
    const scale = Math.min(1, room.width / width, room.height / height);
    const printed = height * scale;
    if (!best || scale > best.scale + 1e-9 || (scale > best.scale - 1e-9 && printed < best.printed))
      best = { cols, scale, printed };
  }
  const cols = best!.cols;
  const rows = rowsFor(cols);

  const boxes = new Map<string, Box>();
  const rowBottom: number[] = [];
  let y = 0;
  rows.forEach((r, i) => {
    r.ids.forEach((id, c) => {
      const n = node.get(id)!;
      const x = c * (colW + SERPENTINE_GAP) + colW / 2;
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
  const rightEdge = (cols - 1) * (colW + SERPENTINE_GAP) + colW;

  const edges: Record<string, PlannedEdge> = {};
  const extra: Point[] = [];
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
    const k = Math.floor((points.length - 1) / 2);
    const label =
      points.length === 3
        ? points[1]!
        : { x: (points[k]!.x + points[k + 1]!.x) / 2, y: (points[k]!.y + points[k + 1]!.y) / 2 };
    extra.push(...points);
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
