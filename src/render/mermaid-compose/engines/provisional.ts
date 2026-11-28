/**
 * Provisional engine of step 7.3 (docs/PLAN_MAESTRO.md, Phase 7): enough to run the measure →
 * plan → draw pipeline end to end. It is replaced by the engines of steps 7.5 and 7.6.
 *
 * - A chain of SERPENTINE_MIN or more nodes is folded into rows, every row read left to right,
 *   the edge to the next row returning to its start through the gap between rows.
 * - Anything else is laid out in layers by longest path along the written direction, with one
 *   barycentre sweep, elbow routes and back edges around the outside.
 *
 * Subgraphs are not handled here (the bento engine of step 7.5 will): `planProvisional` returns
 * a reason instead of a plan.
 */
import type { Archetype } from "../directives.js";
import type { Direction, LayoutPlan, MeasuredEdge, MeasuredGraph, Point } from "../types.js";

/** Serpentine only for chains this long (author's decision, §5.4 of the specification). */
export const SERPENTINE_MIN = 8;

const GRID = 8;
const GAP_ACROSS = 32;
const GAP_ALONG = 56;
const SERPENTINE_GAP = 56;

export interface Box {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  order: number;
}

export const direction = (written: string): Direction =>
  written === "TD"
    ? "TB"
    : written === "BT" || written === "LR" || written === "RL"
      ? written
      : "TB";
export const horizontal = (d: Direction) => d === "LR" || d === "RL";
export const snap = (v: number) => Math.round(v / GRID) * GRID;

/** Width and height of a column and page, to choose the number of serpentine columns. */
export interface Room {
  width: number;
  height: number;
}

export function planProvisional(
  g: MeasuredGraph,
  room: Room,
  labelShift: number,
  /** The analyser's archetype; without it, a chain of SERPENTINE_MIN nodes is a serpentine. */
  archetype?: Archetype,
): LayoutPlan | { fallback: string } {
  if (g.clusters.length) return { fallback: "subgraphs (step 7.5)" };
  const root = direction(g.direction);
  const boxes = g.nodes.map((n) => ({
    id: n.id,
    x: 0,
    y: 0,
    w: n.width,
    h: n.height,
    order: n.order,
  }));
  const byId = new Map(boxes.map((b) => [b.id, b]));
  const edges = g.edges.filter((e) => e.pattern !== "invisible");
  const back = backEdges(boxes, edges);
  const forward = edges.filter((e) => !back.has(e));

  const chain =
    (archetype === undefined ? boxes.length >= SERPENTINE_MIN : archetype === "serpentine") &&
    back.size === 0 &&
    forward.length === boxes.length - 1 &&
    boxes.every(
      (b) =>
        forward.filter((e) => e.from === b.id).length <= 1 &&
        forward.filter((e) => e.to === b.id).length <= 1,
    );
  const engine = chain
    ? serpentine(boxes, forward, byId, room)
    : layered(boxes, forward, byId, root, g.edges);

  for (const b of boxes) {
    b.x = snap(b.x);
    b.y = snap(b.y);
  }
  const plan: LayoutPlan = {
    engine,
    nodes: Object.fromEntries(boxes.map((b) => [b.id, { x: b.x, y: b.y }])),
    clusters: {},
    edges: {},
    labelShift,
    width: 0,
    height: 0,
  };
  const left = Math.min(...boxes.map((b) => b.x - b.w / 2));
  const right = Math.max(...boxes.map((b) => b.x + b.w / 2));
  const top = Math.min(...boxes.map((b) => b.y - b.h / 2));
  const bottom = Math.max(...boxes.map((b) => b.y + b.h / 2));
  let lane = 0;
  for (const e of g.edges) {
    const a = byId.get(e.from)!;
    const b = byId.get(e.to)!;
    let points: Point[];
    if (back.has(e)) {
      const off = 28 + 16 * lane++;
      points = horizontal(root)
        ? [a, { x: a.x, y: bottom + off }, { x: b.x, y: bottom + off }, b]
        : [a, { x: right + off, y: a.y }, { x: right + off, y: b.y }, b];
    } else if (Math.abs(a.x - b.x) < 1 || Math.abs(a.y - b.y) < 1) {
      points = [a, mid(a, b), b];
    } else if (horizontal(root) && !chain) {
      const m =
        a.x < b.x ? (a.x + a.w / 2 + b.x - b.w / 2) / 2 : (a.x - a.w / 2 + b.x + b.w / 2) / 2;
      points = [a, { x: m, y: a.y }, { x: m, y: b.y }, b];
    } else {
      // Vertical elbow; between serpentine rows, the carriage return through the gap.
      const m =
        a.y < b.y ? (a.y + a.h / 2 + b.y - b.h / 2) / 2 : (a.y - a.h / 2 + b.y + b.h / 2) / 2;
      points = [a, { x: a.x, y: m }, { x: b.x, y: m }, b];
    }
    const label = points.length === 3 ? points[1]! : mid(points[1]!, points[2]!);
    plan.edges[e.id] = {
      points: points.map((p) => ({ x: p.x, y: p.y })),
      curve: "rounded",
      ...(e.label ? { label: { x: label.x, y: label.y } } : {}),
    };
  }
  const lanes = lane ? 28 + 16 * lane : 0;
  plan.width = right - left + (horizontal(root) ? 0 : lanes);
  plan.height = bottom - top + (horizontal(root) ? lanes : 0);
  return plan;
}

const mid = (p: Point, q: Point): Point => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

/** Edges that close a cycle, found by depth-first search from the sources in source order. */
export function backEdges(boxes: Box[], edges: MeasuredEdge[]): Set<MeasuredEdge> {
  const back = new Set<MeasuredEdge>();
  const state = new Map<string, 1 | 2>();
  const visit = (id: string) => {
    state.set(id, 1);
    for (const e of edges.filter((e) => e.from === id)) {
      const s = state.get(e.to);
      if (s === 1) back.add(e);
      else if (!s) visit(e.to);
    }
    state.set(id, 2);
  };
  const targets = new Set(edges.map((e) => e.to));
  for (const b of boxes.filter((b) => !targets.has(b.id))) if (!state.get(b.id)) visit(b.id);
  for (const b of boxes) if (!state.get(b.id)) visit(b.id);
  return back;
}

function serpentine(
  boxes: Box[],
  forward: MeasuredEdge[],
  byId: Map<string, Box>,
  room: Room,
): string {
  const start = boxes.find((b) => !forward.some((e) => e.to === b.id))!;
  const seq = [start];
  while (seq.length < boxes.length) {
    const next = forward.find((e) => e.from === seq.at(-1)!.id);
    if (!next) break;
    seq.push(byId.get(next.to)!);
  }
  const colW = Math.max(...seq.map((b) => b.w));
  let best: { cols: number; scale: number; height: number } | undefined;
  for (let cols = 2; cols <= Math.min(5, seq.length - 1); cols++) {
    const rows = Math.ceil(seq.length / cols);
    let h = (rows - 1) * SERPENTINE_GAP;
    for (let r = 0; r < rows; r++)
      h += Math.max(...seq.slice(r * cols, r * cols + cols).map((b) => b.h));
    const w = cols * colW + (cols - 1) * SERPENTINE_GAP;
    const scale = Math.min(1, room.width / w, room.height / h);
    const printed = h * scale;
    // The largest print scale first, then the shortest: folding must not shrink the text.
    if (!best || scale > best.scale + 1e-9 || (scale > best.scale - 1e-9 && printed < best.height))
      best = { cols, scale, height: printed };
  }
  const cols = best!.cols;
  let y = 0;
  for (let r = 0; r * cols < seq.length; r++) {
    const row = seq.slice(r * cols, r * cols + cols);
    const rowH = Math.max(...row.map((b) => b.h));
    row.forEach((b, c) => {
      b.x = c * (colW + SERPENTINE_GAP) + colW / 2;
      b.y = y + rowH / 2;
    });
    y += rowH + SERPENTINE_GAP;
  }
  return `serpentine ${cols}×${Math.ceil(seq.length / cols)}`;
}

export function layered(
  boxes: Box[],
  forward: MeasuredEdge[],
  byId: Map<string, Box>,
  root: Direction,
  all: MeasuredEdge[],
): string {
  const layer = new Map(boxes.map((b) => [b.id, 0]));
  for (let i = 0; i < boxes.length; i++)
    for (const e of forward)
      layer.set(e.to, Math.max(layer.get(e.to)!, layer.get(e.from)! + Math.max(1, e.minlen)));
  const layers: Box[][] = [];
  for (const b of boxes) (layers[layer.get(b.id)!] ??= []).push(b);
  const across = horizontal(root);
  const labelRoom = Math.max(0, ...all.map((e) => (across ? e.labelWidth : e.labelHeight)));
  const gapAlong = Math.max(GAP_ALONG, labelRoom + 32);
  let along = 0;
  const slot = new Map<string, number>();
  for (const L of layers.filter(Boolean)) {
    const bary = (b: Box) => {
      const preds = forward.filter((e) => e.to === b.id && slot.has(e.from));
      return preds.length
        ? preds.reduce((s, e) => s + slot.get(e.from)!, 0) / preds.length
        : b.order;
    };
    L.sort((a, b) => bary(a) - bary(b) || a.order - b.order);
    const thick = Math.max(...L.map((b) => (across ? b.w : b.h)));
    const total = L.reduce((s, b) => s + (across ? b.h : b.w), 0) + GAP_ACROSS * (L.length - 1);
    let cross = -total / 2;
    for (const b of L) {
      const size = across ? b.h : b.w;
      const c = cross + size / 2;
      slot.set(b.id, c);
      if (across) [b.x, b.y] = [along + thick / 2, c];
      else [b.x, b.y] = [c, along + thick / 2];
      cross += size + GAP_ACROSS;
    }
    along += thick + gapAlong;
  }
  if (root === "BT" || root === "RL")
    for (const b of byId.values()) {
      if (across) b.x = along - b.x;
      else b.y = along - b.y;
    }
  return `layered ${layers.filter(Boolean).length} layers`;
}
