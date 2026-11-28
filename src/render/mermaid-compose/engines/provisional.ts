/**
 * Provisional engine of step 7.3 (docs/PLAN_MAESTRO.md, Phase 7): layers by longest path along
 * the written direction, with one barycentre sweep, elbow routes and back edges around the
 * outside. It draws what no archetype engine takes until the layered engine of step 7.6; its
 * layering also serves the bento engine inside each subgraph.
 *
 * Subgraphs are not handled here (the bento engine of step 7.5 will): `planProvisional` returns
 * a reason instead of a plan.
 */
import type { Direction, LayoutPlan, MeasuredEdge, MeasuredGraph, Point } from "../types.js";

const GRID = 8;
const GAP_ACROSS = 32;
const GAP_ALONG = 56;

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

/** Width and height of the text column and the page: engines choose by print scale. */
export interface Room {
  width: number;
  height: number;
}

export function planProvisional(
  g: MeasuredGraph,
  room: Room,
  labelShift: number,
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

  const engine = layered(boxes, forward, byId, root, g.edges);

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
    } else if (horizontal(root)) {
      const m =
        a.x < b.x ? (a.x + a.w / 2 + b.x - b.w / 2) / 2 : (a.x - a.w / 2 + b.x + b.w / 2) / 2;
      points = [a, { x: m, y: a.y }, { x: m, y: b.y }, b];
    } else {
      // Vertical elbow.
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
