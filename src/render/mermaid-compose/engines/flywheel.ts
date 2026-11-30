/**
 * The ring engine (§5.1 of docs/ESPECIFICACION_MERMAID_LAYOUT.md): a cycle drawn as a cycle.
 *
 * - The nodes of the ring sit on an ellipse, clockwise from 12 o'clock, in the order of the
 *   cycle. The ellipse is the smallest that keeps nodes and labels FLYWHEEL_GAP apart and the
 *   arcs clear of other nodes. Proportions from tall to wide are tried and the one that prints
 *   largest, then shortest, is kept: a tall ring on a portrait page, a wide one on a landscape
 *   page. Labels are measured at Mermaid's own wrapping width (composeDiagram), in two or three
 *   lines: narrower boxes make a smaller ring, and larger text (§5.1).
 * - Edges along the cycle are arcs of the ellipse, their labels outside the ring. An edge that
 *   goes back to the previous node, or across the ring, is drawn inside it.
 * - Nodes off the ring (an entry, a source of data, an output) go outwards from the ring node
 *   they connect to, further out the further they are from the ring.
 */
import type { AnalyzedGraph } from "../analyze.js";
import type { LayoutPlan, MeasuredEdge, MeasuredNode, PlannedEdge, Point } from "../types.js";
import type { Room } from "./provisional.js";

/** Smallest gap between two boxes (nodes and labels), in px. */
export const FLYWHEEL_GAP = 20;
/**
 * Proportions (horizontal radius / vertical radius) tried for the ellipse. The tall ones fit a
 * portrait text column: the author's training loop prints at 70 % instead of 58 % (§5.1).
 */
export const FLYWHEEL_RATIOS = [0.55, 0.65, 0.75, 0.85, 1, 1.2, 1.45];
/** Gap between a ring node and a node placed outside it, besides the edge's label. */
const OUTSIDE_GAP = 36;
/** How far towards the centre an edge across the ring bends, as a share of the radius. */
const INNER_PULL = 0.35;
/** Points per arc of the ring. */
const ARC_STEPS = 16;

/** A point's direction from the centre, as a unit vector (up when it is the centre). */
const unit = (p: Point): Point => {
  const len = Math.hypot(p.x, p.y);
  return len < 1e-6 ? { x: 0, y: -1 } : { x: p.x / len, y: p.y / len };
};

interface Box extends Point {
  w: number;
  h: number;
}

const gapBetween = (a: Box, b: Box) =>
  Math.max(Math.abs(a.x - b.x) - (a.w + b.w) / 2, Math.abs(a.y - b.y) - (a.h + b.h) / 2);
const inside = (p: Point, b: Box, pad: number) =>
  Math.abs(p.x - b.x) < b.w / 2 + pad && Math.abs(p.y - b.y) < b.h / 2 + pad;
/** Half the extent of a box along a unit direction. */
const extent = (b: { w: number; h: number }, ux: number, uy: number) =>
  (Math.abs(ux) * b.w) / 2 + (Math.abs(uy) * b.h) / 2;

/** The middle of the gap between two boxes, on the line between their centres. */
function gapMiddle(p: Box, q: Box): Point {
  const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
  const ux = (q.x - p.x) / len;
  const uy = (q.y - p.y) / len;
  const from = extent(p, ux, uy);
  const to = len - extent(q, ux, uy);
  const t = (from + Math.max(from, to)) / 2;
  return { x: p.x + ux * t, y: p.y + uy * t };
}

export function planFlywheel(
  a: AnalyzedGraph,
  room: Room,
  labelShift: number,
): LayoutPlan | { fallback: string } {
  const ring = a.ring;
  if (!ring || ring.length < 3) return { fallback: "no ring to draw" };
  if (a.graph.clusters.length) return { fallback: "subgraphs (step 7.5)" };
  let best: { plan: LayoutPlan; scale: number; printed: number } | undefined;
  for (const ratio of FLYWHEEL_RATIOS) {
    const plan = layoutRing(a, ring, ratio, labelShift);
    const scale = Math.min(1, room.width / plan.width, room.height / plan.height);
    const printed = plan.height * scale;
    if (!best || scale > best.scale + 1e-9 || (scale > best.scale - 1e-9 && printed < best.printed))
      best = { plan, scale, printed };
  }
  return best!.plan;
}

function layoutRing(
  a: AnalyzedGraph,
  ring: string[],
  ratio: number,
  labelShift: number,
): LayoutPlan {
  const g = a.graph;
  const node = new Map(g.nodes.map((n) => [n.id, n]));
  const k = ring.length;
  const at = new Map(ring.map((id, i) => [id, i]));
  // Four nodes go on the corners of a rectangle, with straight sides, starting top left: as
  // the author draws such cycles (§2.7 of docs/IDEACION_IA_ESTRUCTURA_Y_OPTIMIZADOR.md).
  const square = k === 4;
  const firstAngle = square ? (-3 * Math.PI) / 4 : -Math.PI / 2;
  const theta = (i: number) => firstAngle + (2 * Math.PI * i) / k;
  const along = (e: MeasuredEdge) =>
    at.has(e.from) && at.has(e.to) && (at.get(e.from)! + 1) % k === at.get(e.to)!;
  const backAlong = (e: MeasuredEdge) =>
    at.has(e.from) && at.has(e.to) && (at.get(e.to)! + 1) % k === at.get(e.from)!;
  const box = (n: MeasuredNode, p: Point): Box => ({ x: p.x, y: p.y, w: n.width, h: n.height });

  let rx = 0;
  let ry = 0;
  const onEllipse = (t: number, scale = 1): Point => ({
    x: rx * scale * Math.cos(t),
    y: ry * scale * Math.sin(t),
  });
  /** Unit normal of the ellipse at angle t, pointing outwards. */
  const normal = (t: number) => {
    const nx = Math.cos(t) / Math.max(rx, 1);
    const ny = Math.sin(t) / Math.max(ry, 1);
    const len = Math.hypot(nx, ny) || 1;
    return { x: nx / len, y: ny / len };
  };
  const arc = (from: number, to: number): Point[] => {
    if (square) {
      const [p, q] = [onEllipse(from), onEllipse(to)];
      return Array.from({ length: ARC_STEPS - 1 }, (_, s) => ({
        x: p.x + ((q.x - p.x) * (s + 1)) / ARC_STEPS,
        y: p.y + ((q.y - p.y) * (s + 1)) / ARC_STEPS,
      }));
    }
    return Array.from({ length: ARC_STEPS - 1 }, (_, s) =>
      onEllipse(from + ((to - from) * (s + 1)) / ARC_STEPS),
    );
  };
  const pulled = (p: Point, q: Point): Point => {
    const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    const len = Math.hypot(m.x, m.y);
    if (len < 1e-6) return m;
    const pull = Math.min(len * 0.9, INNER_PULL * Math.min(rx, ry));
    return { x: m.x - (m.x / len) * pull, y: m.y - (m.y / len) * pull };
  };

  // The smallest ellipse that keeps the ring's nodes and labels apart and its arcs clear.
  let boxes = new Map<string, Box>();
  let labels = new Map<string, Box>();
  const start = Math.max(...ring.map((id) => node.get(id)!.height)) * 0.75;
  for (ry = start; ry < 6000; ry += 4) {
    rx = ry * ratio;
    boxes = new Map(ring.map((id, i) => [id, box(node.get(id)!, onEllipse(theta(i)))]));
    labels = new Map();
    for (const e of g.edges.filter((e) => e.label && (along(e) || backAlong(e)))) {
      const i = at.get(e.from)!;
      if (along(e)) {
        const mid = theta(i) + Math.PI / k;
        // On a rectangle the label goes by the middle of its side, outwards.
        const p = square
          ? {
              x: (onEllipse(theta(i)).x + onEllipse(theta(i + 1)).x) / 2,
              y: (onEllipse(theta(i)).y + onEllipse(theta(i + 1)).y) / 2,
            }
          : onEllipse(mid);
        const n = square ? unit(p) : normal(mid);
        const d = extent({ w: e.labelWidth, h: e.labelHeight }, n.x, n.y) + 6;
        labels.set(e.id, { x: p.x + n.x * d, y: p.y + n.y * d, w: e.labelWidth, h: e.labelHeight });
      } else {
        const m = pulled(boxes.get(e.from)!, boxes.get(e.to)!);
        labels.set(e.id, { ...m, w: e.labelWidth, h: e.labelHeight });
      }
    }
    const all = [...boxes.values(), ...labels.values()];
    const apart = all.every((b, i) =>
      all.slice(i + 1).every((c) => gapBetween(b, c) >= FLYWHEEL_GAP),
    );
    const clear = g.edges.filter(along).every((e) => {
      const i = at.get(e.from)!;
      const others = ring.filter((id) => id !== e.from && id !== e.to).map((id) => boxes.get(id)!);
      return arc(theta(i), theta(i) + (2 * Math.PI) / k).every((p) =>
        others.every((b) => !inside(p, b, 4)),
      );
    });
    if (apart && clear) break;
  }

  // Nodes off the ring, outwards from the nodes they connect to, ring first.
  const placed = new Set(ring);
  for (let pass = 0; pass < g.nodes.length && placed.size < g.nodes.length; pass++) {
    for (const n of g.nodes.filter((n) => !placed.has(n.id))) {
      const links = g.edges.filter(
        (e) => (e.from === n.id && placed.has(e.to)) || (e.to === n.id && placed.has(e.from)),
      );
      if (!links.length) continue;
      const anchors = links.map((e) => boxes.get(e.from === n.id ? e.to : e.from)!);
      const ax = anchors.reduce((s, b) => s + b.x, 0) / anchors.length;
      const ay = anchors.reduce((s, b) => s + b.y, 0) / anchors.length;
      const angle = Math.hypot(ax, ay) < 1e-6 ? -Math.PI / 2 : Math.atan2(ay / ry, ax / rx);
      const ux = Math.cos(angle);
      const uy = Math.sin(angle);
      const label = Math.max(
        0,
        ...links.map((e) => 2 * extent({ w: e.labelWidth, h: e.labelHeight }, ux, uy)),
      );
      // A label sits in the middle of the gap, FLYWHEEL_GAP clear of both nodes.
      let dist =
        extent(anchors[0]!, ux, uy) +
        (label ? label + 2 * FLYWHEEL_GAP : OUTSIDE_GAP) +
        extent({ w: n.width, h: n.height }, ux, uy);
      let b: Box;
      for (;;) {
        b = box(n, { x: ax + ux * dist, y: ay + uy * dist });
        const others = [...boxes.values(), ...labels.values()];
        if (others.every((o) => gapBetween(o, b) >= FLYWHEEL_GAP) || dist > 6000) break;
        dist += 8;
      }
      boxes.set(n.id, b);
      placed.add(n.id);
      for (const e of links.filter((e) => e.label)) {
        const m = gapMiddle(boxes.get(e.from)!, boxes.get(e.to)!);
        labels.set(e.id, { ...m, w: e.labelWidth, h: e.labelHeight });
      }
    }
  }
  // Anything left (not connected to the ring) goes under it.
  let below = ry + Math.max(...[...boxes.values()].map((b) => b.h)) + OUTSIDE_GAP;
  for (const n of g.nodes.filter((n) => !placed.has(n.id))) {
    boxes.set(n.id, box(n, { x: 0, y: below + n.height / 2 }));
    below += n.height + FLYWHEEL_GAP;
  }

  // Routes
  const edges: Record<string, PlannedEdge> = {};
  const points: Point[] = [];
  for (const e of g.edges) {
    const p = boxes.get(e.from)!;
    const q = boxes.get(e.to)!;
    let route: Point[];
    let label: Point | undefined;
    let curve = "catmullRom";
    if (along(e)) {
      const i = at.get(e.from)!;
      const inner = arc(theta(i), theta(i) + (2 * Math.PI) / k).filter(
        (pt) => !inside(pt, p, 2) && !inside(pt, q, 2),
      );
      route = square
        ? [p, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, q]
        : [p, ...(inner.length ? inner : [{ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }]), q];
      if (square) curve = "linear";
      const l = labels.get(e.id);
      if (l) label = { x: l.x, y: l.y };
    } else if (at.has(e.from) && at.has(e.to)) {
      const m = pulled(p, q);
      route = [p, m, q];
      if (e.label) label = labels.get(e.id) ?? m;
    } else {
      const l = labels.get(e.id);
      const m = l ? { x: l.x, y: l.y } : gapMiddle(p, q);
      route = [p, m, q];
      curve = "rounded";
      if (e.label) {
        label = m;
        labels.set(e.id, { ...m, w: e.labelWidth, h: e.labelHeight });
      }
    }
    points.push(...route);
    edges[e.id] = {
      points: route.map((pt) => ({ x: pt.x, y: pt.y })),
      curve,
      ...(label ? { label } : {}),
    };
  }

  const all = [...boxes.values(), ...labels.values()];
  const xs = [...all.flatMap((b) => [b.x - b.w / 2, b.x + b.w / 2]), ...points.map((p) => p.x)];
  const ys = [...all.flatMap((b) => [b.y - b.h / 2, b.y + b.h / 2]), ...points.map((p) => p.y)];
  return {
    engine: square ? "flywheel 4, rectangle" : `flywheel ${k}`,
    nodes: Object.fromEntries([...boxes].map(([id, b]) => [id, { x: b.x, y: b.y }])),
    clusters: {},
    edges,
    labelShift,
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  };
}
