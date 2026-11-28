/**
 * The layered engine (§5.1 of docs/ESPECIFICACION_MERMAID_LAYOUT.md): the general case, laid out
 * by ELK (elkjs) in Node, without the sidecars.
 *
 * - Ports on fixed sides: along the flow, edges enter a node by one side and leave by the
 *   opposite one (north and south in TB); a decision's negative exits leave by the side across
 *   the flow (east in TB, south in LR), and feedback edges leave and come back by that side, so
 *   they climb a lateral channel instead of crossing the drawing.
 * - Centring: Brandes–Köpf node placement, balanced, so that a parent sits over its children.
 * - Contact: ELK ends a route on the box around a node; the last stretch is extended to the
 *   real border of diamonds, circles, stadiums, hexagons and cylinders, and drawn exact.
 * - Sidecars: in a lane on the right (TB, BT) or a dock under the drawing (LR, RL), each at the
 *   barycentre of the nodes it is wired to, and their edges arrive grouped along a bus.
 * - Axis: the written one; with `flip` "auto", also the transposed one, kept when the written
 *   axis prints too small and turning gains enough (the rule classic uses, mermaid-fit.ts).
 */
import type { ElkExtendedEdge, ElkNode, ElkPort } from "elkjs/lib/elk-api.js";
import { FLIP_BELOW, FLIP_GAIN } from "../../mermaid-fit.js";
import type { AnalyzedGraph } from "../analyze.js";
import type { Direction, LayoutPlan, MeasuredNode, PlannedEdge, Point } from "../types.js";
import { direction, horizontal, type Room } from "./provisional.js";

/** Gap between the drawing and the sidecar lane, at the least; each edge adds a track. */
export const LANE_GAP = 48;
/** Room between the drawing (or the sidecars) and the first or last track. */
const TRACK_MARGIN = 16;
/** Distance between the tracks of the edges to the sidecars, one per edge. */
export const TRACK_GAP = 10;
/** Gap between sidecars stacked in the lane. */
export const LANE_STACK = 24;

const ELK_DIRECTION: Record<Direction, string> = {
  TB: "DOWN",
  BT: "UP",
  LR: "RIGHT",
  RL: "LEFT",
};
const TURNED: Record<Direction, Direction> = { TB: "LR", BT: "LR", LR: "TB", RL: "TB" };

type Side = "NORTH" | "SOUTH" | "EAST" | "WEST";
/** Sides of a node for edges coming in, going out, and going aside, per direction. */
const SIDES: Record<Direction, { into: Side; out: Side; aside: Side; back: Side }> = {
  TB: { into: "NORTH", out: "SOUTH", aside: "EAST", back: "WEST" },
  BT: { into: "SOUTH", out: "NORTH", aside: "EAST", back: "WEST" },
  LR: { into: "WEST", out: "EAST", aside: "SOUTH", back: "NORTH" },
  RL: { into: "EAST", out: "WEST", aside: "SOUTH", back: "NORTH" },
};

interface Box extends Point {
  w: number;
  h: number;
}

type Elk = { layout(graph: ElkNode): Promise<ElkNode> };
let elk: Promise<Elk> | undefined;
/** ELK, loaded on first use: 1.5 MB of JavaScript most documents never need. */
const loadElk = () =>
  (elk ??= import("elkjs/lib/elk.bundled.js").then((m) => {
    const ElkConstructor = (m.default ?? m) as unknown as new () => Elk;
    return new ElkConstructor();
  }));

export async function planLayered(
  a: AnalyzedGraph,
  room: Room,
  labelShift: number,
  flip: "auto" | "never" = "auto",
): Promise<LayoutPlan | { fallback: string }> {
  if (a.graph.clusters.length) return { fallback: "subgraphs (bento)" };
  const written = direction(a.graph.direction);
  const plan = await layOut(a, written, labelShift);
  if (flip === "never") return plan;
  const scale = (p: LayoutPlan) => Math.min(1, room.width / p.width, room.height / p.height);
  if (scale(plan) >= FLIP_BELOW - 1e-9) return plan;
  const turned = await layOut(a, TURNED[written], labelShift);
  if (scale(turned) < scale(plan) + FLIP_GAIN - 1e-9) return plan;
  return { ...turned, engine: `${turned.engine}, turned from ${written}` };
}

/** One ELK layout of the graph in direction `dir`, with the sidecars placed after. */
async function layOut(a: AnalyzedGraph, dir: Direction, labelShift: number): Promise<LayoutPlan> {
  const g = a.graph;
  const sides = SIDES[dir];
  const aside = new Set(g.nodes.filter((n) => a.sidecars.includes(n.id)).map((n) => n.id));
  // A sidecar alone with nothing else would leave ELK an empty graph.
  if (aside.size === g.nodes.length) aside.clear();
  const node = new Map(g.nodes.map((n) => [n.id, n]));
  const inner = g.edges.filter((e) => !aside.has(e.from) && !aside.has(e.to));

  // Ports: one per edge end, on the side its kind asks for. Never shared, not even at a
  // decision's tips: the author found merged arrows harder to follow (§5.4).
  const ports = new Map<string, ElkPort[]>(g.nodes.map((n) => [n.id, []]));
  const portFor = (id: string, side: Side, edge: string, end: "in" | "out") => {
    const portId = `${id}::${edge}::${end}`;
    const list = ports.get(id)!;
    if (!list.some((p) => p.id === portId))
      list.push({
        id: portId,
        width: 0,
        height: 0,
        layoutOptions: { "elk.port.side": side },
      });
    return portId;
  };
  const back = new Set<string>();
  const elkEdges: ElkExtendedEdge[] = inner.map((e) => {
    const kind = a.edgeKinds[e.id];
    // A feedback edge goes to ELK the other way round, so that ELK breaks the cycle there and
    // not at an edge of the flow; both its ends are on the side, and the route is turned back.
    if (kind === "feedback") back.add(e.id);
    const [tail, head] = kind === "feedback" ? [e.to, e.from] : [e.from, e.to];
    // Negative exits go aside (east in TB), feedback edges round the other side (west), so the
    // two never share a side of a decision.
    const from = kind === "feedback" ? sides.back : kind === "negative" ? sides.aside : sides.out;
    const to = kind === "feedback" ? sides.back : sides.into;
    return {
      id: e.id,
      sources: [portFor(tail, from, e.id, "out")],
      targets: [portFor(head, to, e.id, "in")],
      labels: e.label
        ? [
            {
              id: `${e.id}::label`,
              text: e.label,
              width: e.labelWidth,
              height: e.labelHeight,
              // On the line, as classic draws it; ELK's default is beside it.
              layoutOptions: { "elk.edgeLabels.inline": "true" },
            },
          ]
        : [],
    };
  });
  const graph: ElkNode = {
    id: "root",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": ELK_DIRECTION[dir],
      "elk.edgeRouting": "ORTHOGONAL",
      "elk.layered.nodePlacement.strategy": "BRANDES_KOEPF",
      "elk.layered.nodePlacement.bk.fixedAlignment": "BALANCED",
      "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
      "elk.spacing.nodeNode": "28",
      "elk.layered.spacing.nodeNodeBetweenLayers": "40",
      "elk.spacing.edgeNode": "16",
      "elk.spacing.edgeEdge": "12",
      "elk.layered.spacing.edgeNodeBetweenLayers": "16",
      "elk.spacing.edgeLabel": "4",
      "elk.edgeLabels.placement": "CENTER",
    },
    children: g.nodes
      .filter((n) => !aside.has(n.id))
      .map((n) => ({
        id: n.id,
        width: n.width,
        height: n.height,
        layoutOptions: { "elk.portConstraints": "FIXED_SIDE" },
        ports: ports.get(n.id)!,
      })),
    edges: elkEdges,
  };
  const out = await (await loadElk()).layout(graph);

  const boxes = new Map<string, Box>();
  for (const c of out.children ?? [])
    boxes.set(c.id, { x: c.x! + c.width! / 2, y: c.y! + c.height! / 2, w: c.width!, h: c.height! });
  const edges: Record<string, PlannedEdge> = {};
  const extra: Point[] = [];
  for (const e of (out.edges ?? []) as ElkExtendedEdge[]) {
    const m = inner.find((x) => x.id === e.id)!;
    const s = e.sections?.[0];
    const p = boxes.get(m.from)!;
    const q = boxes.get(m.to)!;
    let points: Point[];
    let exact = false;
    if (s) {
      points = [s.startPoint, ...(s.bendPoints ?? []), s.endPoint].map((pt) => ({
        x: pt.x,
        y: pt.y,
      }));
      if (back.has(e.id)) points.reverse();
      points[0] = toBorder(points[0]!, points[1]!, p, node.get(m.from)!);
      points[points.length - 1] = toBorder(points.at(-1)!, points.at(-2)!, q, node.get(m.to)!);
      points = withMiddle(dedupe(points));
      exact = true;
    } else {
      points = [p, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, q];
    }
    const l = e.labels?.[0];
    if (l) extra.push({ x: l.x!, y: l.y! }, { x: l.x! + l.width!, y: l.y! + l.height! });
    extra.push(...points);
    edges[e.id] = {
      points,
      curve: "rounded",
      ...(exact ? { exact: true } : {}),
      ...(l && m.label ? { label: { x: l.x! + l.width! / 2, y: l.y! + l.height! / 2 } } : {}),
    };
  }

  if (aside.size) placeSidecars(a, dir, aside, boxes, edges, extra);

  const all = [...boxes.values()];
  const xs = [...all.flatMap((b) => [b.x - b.w / 2, b.x + b.w / 2]), ...extra.map((pt) => pt.x)];
  const ys = [...all.flatMap((b) => [b.y - b.h / 2, b.y + b.h / 2]), ...extra.map((pt) => pt.y)];
  return {
    engine: `layered (ELK ${dir})`,
    nodes: Object.fromEntries([...boxes].map(([id, b]) => [id, { x: b.x, y: b.y }])),
    clusters: {},
    edges,
    labelShift,
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  };
}

/**
 * The sidecars in their lane, and routes for every edge that touches one. The work is done
 * in a frame where the flow runs down and the lane is on the right; for LR and RL the frame is
 * the drawing transposed, so the lane becomes a dock under it.
 */
function placeSidecars(
  a: AnalyzedGraph,
  dir: Direction,
  aside: Set<string>,
  boxes: Map<string, Box>,
  edges: Record<string, PlannedEdge>,
  extra: Point[],
) {
  const g = a.graph;
  const t = horizontal(dir);
  const swap = (p: Point): Point => (t ? { x: p.y, y: p.x } : { x: p.x, y: p.y });
  const swapBox = (b: Box): Box => (t ? { x: b.y, y: b.x, w: b.h, h: b.w } : { ...b });
  const node = new Map(g.nodes.map((n) => [n.id, n]));
  const frame = new Map([...boxes].map(([id, b]) => [id, swapBox(b)]));
  const drawn = [...frame.values()];
  const routes = extra.map(swap);
  const right = Math.max(...drawn.map((b) => b.x + b.w / 2), ...routes.map((p) => p.x));
  const touching = g.edges.filter((e) => aside.has(e.from) || aside.has(e.to));
  // One track per edge between the drawing and the sidecars: arrows do not merge (§5.4).
  const wired = touching.filter((e) => !(aside.has(e.from) && aside.has(e.to)));
  const gap = Math.max(LANE_GAP, 2 * TRACK_MARGIN + TRACK_GAP * Math.max(0, wired.length - 1));
  const firstTrack = right + TRACK_MARGIN;

  // Each sidecar at the barycentre of what it is wired to, stacked without overlap.
  const sizes = new Map(
    [...aside].map((id) => {
      const n = node.get(id)!;
      return [id, t ? { w: n.height, h: n.width } : { w: n.width, h: n.height }];
    }),
  );
  const laneW = Math.max(...[...sizes.values()].map((s) => s.w));
  const laneX = right + gap + laneW / 2;
  const wanted = [...aside].map((id) => {
    const ys = touching
      .flatMap((e) => (e.from === id ? [e.to] : e.to === id ? [e.from] : []))
      .map((other) => frame.get(other)?.y)
      .filter((y): y is number => y !== undefined);
    const mid = drawn.reduce((s, b) => s + b.y, 0) / drawn.length;
    return { id, y: ys.length ? ys.reduce((s, y) => s + y, 0) / ys.length : mid };
  });
  wanted.sort((p, q) => p.y - q.y || node.get(p.id)!.order - node.get(q.id)!.order);
  let floor = -Infinity;
  for (const { id, y } of wanted) {
    const { w, h } = sizes.get(id)!;
    const cy = Math.max(y, floor + h / 2);
    frame.set(id, { x: laneX, y: cy, w, h });
    floor = cy + h / 2 + LANE_STACK;
  }

  // What ELK drew, in the frame: route ends on each node's sides, and horizontal stretches.
  const drawnRoutes = Object.values(edges).map((r) => r.points.map(swap));
  const ends = drawnRoutes.flatMap((r) => [r[0]!, r.at(-1)!]);
  const runs = drawnRoutes.flatMap((r) =>
    r.slice(1).flatMap((q, i) => {
      const p = r[i]!;
      return Math.abs(p.y - q.y) < 0.5
        ? [{ y: p.y, from: Math.min(p.x, q.x), to: Math.max(p.x, q.x) }]
        : [];
    }),
  );
  const blocks = (y: number, from: number, to: number, skip: string) =>
    [...frame].some(
      ([id, b]) =>
        id !== skip &&
        !aside.has(id) &&
        Math.abs(b.y - y) < b.h / 2 + 4 &&
        b.x + b.w / 2 > Math.min(from, to) &&
        b.x - b.w / 2 < Math.max(from, to),
    );

  /**
   * How far from the middle of a side an edge may leave: most of it on a straight side, its
   * middle half on a curved one, or the edge would run along the curve. `sideways` when the
   * side is a left or right one in the drawing; `along` is half its length.
   */
  const reach = (id: string, sideways: boolean, along: number) => {
    const b = swapBox(frame.get(id)!); // the drawing's own axes, where the shape is

    const curved = shapeInset(node.get(id)!.shape, b.w, b.h, 0.9 * along, !sideways) > 1;
    return curved ? along / 2 : Math.max(along / 2, along - 6);
  };

  // Routes. First each edge's way out of its node: from the side that faces the lane, at a point
  // no other edge uses, or, when something stands in the way, under the node's layer.
  const ways = wired.map((e) => {
    const sidecarFirst = aside.has(e.from);
    const sidecar = sidecarFirst ? e.from : e.to;
    const otherId = sidecarFirst ? e.to : e.from;
    const o = frame.get(otherId)!;
    let start: Point[];
    if (!blocks(o.y, o.x, firstTrack, otherId)) {
      const edge = o.x + o.w / 2;
      const taken = ends.filter((p) => Math.abs(p.x - edge) < 1).map((p) => p.y);
      const half = reach(otherId, !t, o.h / 2);
      const y = free(o.y - half, o.y + half, taken);
      start = [{ x: edge, y }];
    } else {
      const bottom = o.y + o.h / 2;
      const takenX = ends.filter((p) => Math.abs(p.y - bottom) < 1).map((p) => p.x);
      const half = reach(otherId, t, o.w / 2);
      const x = free(o.x - half, o.x + half, takenX);
      const band = drawn.filter((b) => Math.abs(b.y - o.y) < (b.h + o.h) / 2);
      const low = Math.max(...band.map((b) => b.y + b.h / 2));
      const tops = drawn.map((b) => b.y - b.h / 2).filter((top) => top > low + 1);
      const high = tops.length ? Math.min(...tops) : low + 40;
      const takenY = runs.filter((r) => r.to > x && r.from < firstTrack).map((r) => r.y);
      const y = free(low, high, takenY, Math.min(8, (high - low) / 4));
      start = [
        { x, y: bottom },
        { x, y },
      ];
    }
    return { e, sidecar, sidecarFirst, start, y: start.at(-1)!.y, entry: 0, track: 0 };
  });
  // Then, for each sidecar, its own entry point per edge along the side that faces the drawing,
  // in the order the edges arrive, and a track per edge: the nearer an edge's way out is to its
  // entry, the nearer the drawing its track, so that tracks do not cross.
  let track = 0;
  for (const id of aside) {
    const mine = ways.filter((w) => w.sidecar === id).sort((p, q) => p.y - q.y);
    if (!mine.length) continue;
    const s = frame.get(id)!;
    // The middle of the side: clear of a cylinder's caps and a stadium's curves.
    const half = Math.min(reach(id, !t, s.h / 2), 0.3 * s.h);
    mine.forEach((w, k) => {
      w.entry = mine.length === 1 ? s.y : s.y - half + (2 * half * k) / (mine.length - 1);
    });
    for (const w of [...mine].sort((p, q) => Math.abs(p.y - p.entry) - Math.abs(q.y - q.entry)))
      w.track = track++;
  }
  const routesTo = new Map<string, Point[]>();
  for (const w of ways) {
    const s = frame.get(w.sidecar)!;
    const x = firstTrack + w.track * TRACK_GAP;
    routesTo.set(w.e.id, [
      ...w.start,
      { x, y: w.y },
      { x, y: w.entry },
      { x: s.x - s.w / 2, y: w.entry },
    ]);
  }
  // Between two sidecars: round the lane's far side.
  for (const e of touching.filter((x) => aside.has(x.from) && aside.has(x.to))) {
    const [o, s] = [frame.get(e.from)!, frame.get(e.to)!];
    const side = laneX + laneW / 2 + LANE_GAP / 2;
    routesTo.set(e.id, [
      { x: o.x + o.w / 2, y: o.y },
      { x: side, y: o.y },
      { x: side, y: s.y },
      { x: s.x + s.w / 2, y: s.y },
    ]);
  }

  for (const e of touching) {
    const points = routesTo.get(e.id)!;
    if (aside.has(e.from) && !aside.has(e.to)) points.reverse();
    let route = points.map(swap);
    const first = swapBox(frame.get(e.from)!);
    const last = swapBox(frame.get(e.to)!);
    route[0] = toBorder(route[0]!, route[1]!, first, node.get(e.from)!);
    route[route.length - 1] = toBorder(route.at(-1)!, route.at(-2)!, last, node.get(e.to)!);
    route = withMiddle(dedupe(route));
    extra.push(...route);
    const k = Math.floor((route.length - 1) / 2);
    edges[e.id] = {
      points: route,
      exact: true,
      curve: "rounded",
      ...(e.label
        ? {
            label: {
              x: (route[k]!.x + route[k + 1]!.x) / 2,
              y: (route[k]!.y + route[k + 1]!.y) / 2,
            },
          }
        : {}),
    };
  }
  for (const id of aside) boxes.set(id, swapBox(frame.get(id)!));
}

/**
 * The point of [lo, hi], `margin` inside its ends, farthest from every `taken` one; the middle
 * when nothing is taken: where a new edge can leave a side without running along another.
 */
export function free(lo: number, hi: number, taken: number[], margin = 0): number {
  const mid = (lo + hi) / 2;
  let best = mid;
  let room = -Infinity;
  for (let v = lo + margin; v <= hi - margin + 1e-9; v += 1) {
    const d = Math.min(Infinity, ...taken.map((t) => Math.abs(t - v)));
    if (
      d > room + 1e-9 ||
      (Math.abs(d - room) < 1e-9 && Math.abs(v - mid) < Math.abs(best - mid))
    ) {
      best = v;
      room = d;
    }
  }
  return taken.length ? best : mid;
}

/** Consecutive points that coincide would turn Mermaid's arrowheads (§12.2, rule 6). */
function dedupe(points: Point[]): Point[] {
  return points.filter(
    (p, i) => i === 0 || Math.abs(p.x - points[i - 1]!.x) + Math.abs(p.y - points[i - 1]!.y) > 0.5,
  );
}

/** Mermaid needs three points at least (§12.2, rule 1). */
function withMiddle(points: Point[]): Point[] {
  if (points.length >= 3) return points;
  const [p, q] = [points[0]!, points.at(-1)!];
  return [p, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, q];
}

/**
 * Move a route's end `end`, which ELK left on the box around the node, to the node's real
 * border, along the route's last stretch (from `next`, axis-aligned). Rectangles stay as they
 * are; so does an end that is not on the box or a stretch that is not straight.
 */
export function toBorder(end: Point, next: Point, box: Box, n: Pick<MeasuredNode, "shape">): Point {
  const hw = box.w / 2;
  const hh = box.h / 2;
  const dx = end.x - box.x;
  const dy = end.y - box.y;
  const vertical = Math.abs(next.x - end.x) < 0.5 && Math.abs(Math.abs(dy) - hh) < 1;
  const sideways = Math.abs(next.y - end.y) < 0.5 && Math.abs(Math.abs(dx) - hw) < 1;
  if (!vertical && !sideways) return end;
  const inset = shapeInset(n.shape, box.w, box.h, vertical ? dx : dy, vertical);
  if (inset <= 0) return end;
  return vertical
    ? { x: end.x, y: end.y - Math.sign(dy) * inset }
    : { x: end.x - Math.sign(dx) * inset, y: end.y };
}

/**
 * How far inside its box a shape's border is, at offset `off` from the centre along the side
 * (x for the top and bottom sides, `vertical`; y for the left and right ones).
 */
export function shapeInset(
  shape: string,
  w: number,
  h: number,
  off: number,
  vertical: boolean,
): number {
  const half = vertical ? h / 2 : w / 2; // from the centre to the box side the end is on
  const along = vertical ? w / 2 : h / 2; // half the side the end is on
  const u = Math.min(1, Math.abs(off) / along);
  switch (shape) {
    case "diamond":
    case "question":
    case "decision":
    case "diam":
      return half * u;
    case "circle":
    case "circ":
    case "doublecircle":
    case "dbl-circ":
    case "ellipse":
      return half * (1 - Math.sqrt(1 - u * u));
    case "stadium":
    case "terminal":
    case "pill": {
      const r = h / 2;
      if (!vertical) return r - Math.sqrt(Math.max(0, r * r - off * off));
      const t = Math.max(0, Math.abs(off) - (w / 2 - r));
      return r - Math.sqrt(Math.max(0, r * r - t * t));
    }
    case "hexagon":
    case "hex":
    case "prepare": {
      const m = h / 4;
      if (!vertical) return m * u;
      const t = Math.max(0, Math.abs(off) - (w / 2 - m));
      return (t * h) / (2 * m);
    }
    case "cylinder":
    case "cyl":
    case "database":
    case "db": {
      if (!vertical) return 0;
      const rx = w / 2;
      const ry = rx / (2.5 + w / 50);
      return ry * (1 - Math.sqrt(1 - u * u));
    }
    default:
      return 0;
  }
}
