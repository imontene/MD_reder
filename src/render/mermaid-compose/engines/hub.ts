/**
 * The hub engine (§5.1 of docs/ESPECIFICACION_MERMAID_LAYOUT.md): a node most others hang from,
 * in the middle, with its branches in two wings of similar height.
 *
 * - Branches (what is left connected once the hub is removed) that feed the hub go to the west
 *   wing and those it feeds to the east, when there are both; when all go the same way, the
 *   first ones in source order go west until the wing holds half the height, the rest east.
 * - Inside a branch, nodes go outwards by their distance from the hub, one column per step.
 * - The hub's edges leave through a vertical channel on each side, like a bus; edges inside a
 *   branch run between its columns.
 */
import type { AnalyzedGraph } from "../analyze.js";
import type { LayoutPlan, PlannedEdge, Point } from "../types.js";
import type { Room } from "./provisional.js";

/** Gap between the hub and a wing (the channel), besides any edge label. */
export const HUB_CHANNEL = 48;
/** Gap between branches stacked in a wing, and between columns of a branch. */
export const HUB_GAP = 24;

interface Box extends Point {
  w: number;
  h: number;
}

interface Branch {
  ids: string[];
  /** Columns outwards from the hub: distance 1, 2… */
  columns: string[][];
  feedsHub: boolean;
  fedByHub: boolean;
  order: number;
  w: number;
  h: number;
}

export function planHub(
  a: AnalyzedGraph,
  _room: Room,
  labelShift: number,
): LayoutPlan | { fallback: string } {
  const g = a.graph;
  const hub = a.hub;
  if (!hub) return { fallback: "no hub" };
  if (g.clusters.length) return { fallback: "subgraphs (bento)" };
  const node = new Map(g.nodes.map((n) => [n.id, n]));
  const visible = g.edges.filter((e) => e.pattern !== "invisible" && e.from !== e.to);
  const neighbours = (id: string) =>
    visible
      .flatMap((e) => (e.from === id ? [e.to] : e.to === id ? [e.from] : []))
      .filter((n) => n !== hub);

  // Branches: connected pieces once the hub is removed, with each node's distance from it.
  const seen = new Set<string>([hub]);
  const branches: Branch[] = [];
  for (const start of g.nodes.map((n) => n.id)) {
    if (seen.has(start)) continue;
    const ids = [start];
    seen.add(start);
    for (let k = 0; k < ids.length; k++)
      for (const m of neighbours(ids[k]!))
        if (!seen.has(m)) {
          seen.add(m);
          ids.push(m);
        }
    // Distance from the hub, breadth first from the nodes it touches.
    const touchesHub = (id: string) =>
      visible.some((e) => (e.from === hub && e.to === id) || (e.to === hub && e.from === id));
    const queue = ids.filter(touchesHub);
    if (!queue.length) queue.push(ids[0]!);
    const dist = new Map(queue.map((id) => [id, 1]));
    for (let k = 0; k < queue.length; k++)
      for (const m of neighbours(queue[k]!))
        if (!dist.has(m)) {
          dist.set(m, dist.get(queue[k]!)! + 1);
          queue.push(m);
        }
    const depth = Math.max(...ids.map((id) => dist.get(id) ?? 1));
    const columns = Array.from({ length: depth }, (_, d) =>
      ids
        .filter((id) => (dist.get(id) ?? 1) === d + 1)
        .sort((p, q) => node.get(p)!.order - node.get(q)!.order),
    );
    const colH = columns.map(
      (c) => c.reduce((s, id) => s + node.get(id)!.height, 0) + HUB_GAP * (c.length - 1),
    );
    const colW = columns.map((c) => Math.max(...c.map((id) => node.get(id)!.width)));
    branches.push({
      ids,
      columns,
      feedsHub: visible.some((e) => e.to === hub && ids.includes(e.from)),
      fedByHub: visible.some((e) => e.from === hub && ids.includes(e.to)),
      order: Math.min(...ids.map((id) => node.get(id)!.order)),
      w: colW.reduce((s, w) => s + w, 0) + HUB_GAP * (columns.length - 1),
      h: Math.max(...colH),
    });
  }
  branches.sort((p, q) => p.order - q.order);

  // Wings: inputs west and outputs east when there are both; else half the height each.
  const mixed =
    branches.some((b) => b.feedsHub && !b.fedByHub) &&
    branches.some((b) => b.fedByHub && !b.feedsHub);
  const west: Branch[] = [];
  const east: Branch[] = [];
  const total = branches.reduce((s, b) => s + b.h, 0);
  let westH = 0;
  for (const b of branches) {
    const goWest = mixed ? b.feedsHub && !b.fedByHub : westH + b.h / 2 <= total / 2 + 1e-9;
    (goWest ? west : east).push(b);
    if (goWest) westH += b.h;
  }

  const h = node.get(hub)!;
  const labelRoom = Math.max(
    0,
    ...visible.filter((e) => e.from === hub || e.to === hub).map((e) => e.labelWidth),
  );
  const channel = HUB_CHANNEL + labelRoom;
  const boxes = new Map<string, Box>([[hub, { x: 0, y: 0, w: h.width, h: h.height }]]);
  const placeWing = (wing: Branch[], side: -1 | 1) => {
    const height = wing.reduce((s, b) => s + b.h, 0) + HUB_GAP * Math.max(0, wing.length - 1);
    let top = -height / 2;
    for (const b of wing) {
      let x = side * (h.width / 2 + channel);
      b.columns.forEach((col) => {
        const w = Math.max(...col.map((id) => node.get(id)!.width));
        const colH =
          col.reduce((s, id) => s + node.get(id)!.height, 0) + HUB_GAP * (col.length - 1);
        let y = top + (b.h - colH) / 2;
        for (const id of col) {
          const n = node.get(id)!;
          boxes.set(id, { x: x + (side * w) / 2, y: y + n.height / 2, w: n.width, h: n.height });
          y += n.height + HUB_GAP;
        }
        x += side * (w + HUB_GAP);
      });
      top += b.h + HUB_GAP;
    }
  };
  placeWing(west, -1);
  placeWing(east, 1);

  const edges: Record<string, PlannedEdge> = {};
  const extra: Point[] = [];
  for (const e of g.edges) {
    const p = boxes.get(e.from)!;
    const q = boxes.get(e.to)!;
    let points: Point[];
    if (Math.abs(p.y - q.y) < 1) {
      points = [p, { x: (p.x + q.x) / 2, y: p.y }, q];
    } else if (e.from === hub || e.to === hub) {
      // Through the channel on the branch's side of the hub.
      const other = e.from === hub ? q : p;
      const m = Math.sign(other.x) * (h.width / 2 + channel / 2);
      points = [p, { x: m, y: p.y }, { x: m, y: q.y }, q];
    } else {
      const m = (p.x + q.x) / 2;
      points = [p, { x: m, y: p.y }, { x: m, y: q.y }, q];
    }
    const label =
      points.length === 3
        ? points[1]!
        : e.from === hub
          ? { x: (points[2]!.x + points[3]!.x) / 2, y: points[2]!.y }
          : { x: (points[1]!.x + points[2]!.x) / 2, y: (points[1]!.y + points[2]!.y) / 2 };
    extra.push(...points);
    edges[e.id] = {
      points: points.map((pt) => ({ x: pt.x, y: pt.y })),
      curve: "rounded",
      ...(e.label ? { label: { x: label.x, y: label.y } } : {}),
    };
  }

  const all = [...boxes.values()];
  const xs = [...all.flatMap((b) => [b.x - b.w / 2, b.x + b.w / 2]), ...extra.map((pt) => pt.x)];
  const ys = [...all.flatMap((b) => [b.y - b.h / 2, b.y + b.h / 2]), ...extra.map((pt) => pt.y)];
  return {
    engine: `hub ${west.length}+${east.length}`,
    nodes: Object.fromEntries([...boxes].map(([id, b]) => [id, { x: b.x, y: b.y }])),
    clusters: {},
    edges,
    labelShift,
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  };
}
