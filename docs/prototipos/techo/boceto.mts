// Prototype of path B's realizer (docs/IDEACION_IA_ESTRUCTURA_Y_OPTIMIZADOR.md): a layout drawn
// from a "boceto", a sketch that says where each node goes on a grid and how some edges run.
//
// Sketch format (bocetos.json, one entry per diagram):
//   nodos:       { id: [fila, columna] } rows top to bottom and columns left to right, from 1;
//                halves centre a node between two (e.g. [1, 1.5]); an empty column or row
//                spaces its neighbours more
//   rutas:       { "A>B": { sale, entra, por } } sides "arriba" | "abajo" | "izquierda" | "derecha";
//                `por` sends the edge along an outer corridor on that side of the drawing
//   mismo_ancho: [[ids]] boxes the author wants equally wide (recorded; Mermaid sizes the boxes)
// Subgraphs are drawn around their nodes; an edge to a subgraph starts or ends on its frame.
import { toBorder } from "../../../src/render/mermaid-compose/engines/layered.ts";
import type {
  LayoutPlan,
  MeasuredGraph,
  PlannedEdge,
  Point,
} from "../../../src/render/mermaid-compose/types.ts";

export type Side = "arriba" | "abajo" | "izquierda" | "derecha";
export interface Sketch {
  nodos: Record<string, [number, number]>;
  rutas?: Record<string, { sale?: Side; entra?: Side; por?: Side }>;
  mismo_ancho?: string[][];
}

const COL_GAP = 48;
const ROW_GAP = 56;
const FRAME_PAD = 16;
const STUB = 24;
const CORRIDOR = 28;

interface Box extends Point {
  w: number;
  h: number;
}

export function planSketch(g: MeasuredGraph, sketch: Sketch, labelShift: number): LayoutPlan {
  const node = new Map(g.nodes.map((n) => [n.id, n]));
  const missing = g.nodes.filter((n) => !sketch.nodos[n.id]).map((n) => n.id);
  if (missing.length) throw new Error(`sketch misses ${missing.join(", ")}`);
  const framed = g.clusters.length > 0;

  // Grid: integer rows and columns get the size of their largest node; halves sit between.
  const cells = Object.entries(sketch.nodos).filter(([id]) => node.has(id));
  const span = (k: 0 | 1) => {
    const v = cells.map(([, p]) => p[k]);
    return [Math.floor(Math.min(...v)), Math.ceil(Math.max(...v))] as const;
  };
  const size = (k: 0 | 1, i: number) =>
    Math.max(
      0,
      ...cells
        .filter(([, p]) => p[k] === i)
        .map(([id]) => (k === 0 ? node.get(id)!.height : node.get(id)!.width)),
    );
  /** Gap after row/column i: room for the labels of the edges that cross it. */
  const gapAfter = (k: 0 | 1, i: number) => {
    let gap = k === 0 ? ROW_GAP : COL_GAP;
    if (framed) gap += 2 * FRAME_PAD + 24;
    for (const e of g.edges.filter((e) => e.label)) {
      const [a, b] = [sketch.nodos[e.from], sketch.nodos[e.to]];
      if (!a || !b) continue;
      const crosses = Math.min(a[k], b[k]) <= i && Math.max(a[k], b[k]) >= i + 1;
      const other = k === 0 ? 1 : 0;
      const along = Math.abs(a[other] - b[other]) < 1e-9;
      if (crosses && along)
        gap = Math.max(gap, (k === 0 ? e.labelHeight : e.labelWidth) + 2 * STUB);
    }
    return gap;
  };
  const axis = (k: 0 | 1) => {
    const [lo, hi] = span(k);
    const at = new Map<number, number>();
    let pos = 0;
    for (let i = lo; i <= hi; i++) {
      const s = size(k, i);
      if (i > lo) pos += size(k, i - 1) / 2 + gapAfter(k, i - 1) + s / 2;
      at.set(i, pos);
    }
    return (v: number) => {
      const f = Math.floor(v);
      const c = Math.ceil(v);
      return f === c ? at.get(f)! : at.get(f)! + (at.get(c)! - at.get(f)!) * (v - f);
    };
  };
  const yOf = axis(0);
  const xOf = axis(1);
  const boxes = new Map<string, Box>();
  for (const [id, [r, c]] of cells) {
    const n = node.get(id)!;
    boxes.set(id, { x: xOf(c), y: yOf(r), w: n.width, h: n.height });
  }

  // Frames around their nodes (nested ones too), with the title band on top.
  const clusters: LayoutPlan["clusters"] = {};
  const inside = (cid: string): string[] =>
    g.nodes
      .filter((n) => {
        let p = n.parentId;
        while (p && p !== cid) p = g.clusters.find((c) => c.id === p)?.parentId;
        return p === cid;
      })
      .map((n) => n.id);
  const depth = (cid: string): number => {
    const p = g.clusters.find((c) => c.id === cid)?.parentId;
    return p ? 1 + depth(p) : 0;
  };
  for (const c of [...g.clusters].sort((a, b) => depth(b.id) - depth(a.id))) {
    const members = [
      ...inside(c.id).map((id) => boxes.get(id)!),
      ...g.clusters.filter((k) => k.parentId === c.id).map((k) => boxes.get(k.id)!),
    ].filter(Boolean);
    if (!members.length) continue;
    const x0 = Math.min(...members.map((b) => b.x - b.w / 2)) - FRAME_PAD;
    const x1 = Math.max(...members.map((b) => b.x + b.w / 2)) + FRAME_PAD;
    const y0 = Math.min(...members.map((b) => b.y - b.h / 2)) - FRAME_PAD - c.titleHeight - 8;
    const y1 = Math.max(...members.map((b) => b.y + b.h / 2)) + FRAME_PAD;
    const w = Math.max(x1 - x0, c.titleWidth + 2 * FRAME_PAD);
    const box = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w, h: y1 - y0 };
    boxes.set(c.id, box);
    clusters[c.id] = { x: box.x, y: box.y, width: box.w, height: box.h };
  }

  // Sides of each edge: as the sketch says, else from where the other end is.
  const all = [...boxes.values()];
  const bounds = {
    left: Math.min(...all.map((b) => b.x - b.w / 2)),
    right: Math.max(...all.map((b) => b.x + b.w / 2)),
    top: Math.min(...all.map((b) => b.y - b.h / 2)),
    bottom: Math.max(...all.map((b) => b.y + b.h / 2)),
  };
  const facing = (p: Box, q: Box): [Side, Side] => {
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    if (Math.abs(dy) >= Math.abs(dx) * 0.6)
      return dy >= 0 ? ["abajo", "arriba"] : ["arriba", "abajo"];
    return dx >= 0 ? ["derecha", "izquierda"] : ["izquierda", "derecha"];
  };
  interface End {
    edge: string;
    id: string;
    side: Side;
    toward: Point;
  }
  const routes = g.edges.map((e) => {
    const p = boxes.get(e.from)!;
    const q = boxes.get(e.to)!;
    const rule = sketch.rutas?.[`${e.from}>${e.to}`] ?? {};
    const [s1, s2] = facing(p, q);
    return { e, p, q, sale: rule.sale ?? s1, entra: rule.entra ?? s2, por: rule.por };
  });
  // One point per edge end on each side, spread along it in the order of the other ends.
  const ends: End[] = routes.flatMap((r) => [
    { edge: r.e.id, id: r.e.from, side: r.sale, toward: r.q },
    { edge: r.e.id, id: r.e.to, side: r.entra, toward: r.p },
  ]);
  const portOf = new Map<string, Point>();
  for (const [key, group] of groupBy(ends, (x) => `${x.id}|${x.side}`)) {
    const id = key.split("|")[0]!;
    const b = boxes.get(id)!;
    const vertical = group[0]!.side === "arriba" || group[0]!.side === "abajo";
    group.sort((u, v) => (vertical ? u.toward.x - v.toward.x : u.toward.y - v.toward.y));
    group.forEach((x, i) => {
      const t = (i + 1) / (group.length + 1) - 0.5;
      const along = vertical
        ? b.w * t * (group.length > 1 ? 0.8 : 0)
        : b.h * t * (group.length > 1 ? 0.6 : 0);
      const pt =
        x.side === "arriba"
          ? { x: b.x + along, y: b.y - b.h / 2 }
          : x.side === "abajo"
            ? { x: b.x + along, y: b.y + b.h / 2 }
            : x.side === "izquierda"
              ? { x: b.x - b.w / 2, y: b.y + along }
              : { x: b.x + b.w / 2, y: b.y + along };
      portOf.set(`${x.edge}|${x.id}|${x.side}`, pt);
    });
  }

  const corridors = new Map<Side, number>();
  const isV = (s: Side) => s === "arriba" || s === "abajo";
  const edges: Record<string, PlannedEdge> = {};
  const extra: Point[] = [];
  for (const r of routes) {
    const a = portOf.get(`${r.e.id}|${r.e.from}|${r.sale}`)!;
    const b = portOf.get(`${r.e.id}|${r.e.to}|${r.entra}`)!;
    let pts: Point[];
    if (r.por) {
      const k = corridors.get(r.por) ?? 0;
      corridors.set(r.por, k + 1);
      // Far enough out that the edge's label, centred on the corridor, clears the drawing.
      const room = r.e.label ? (isV(r.por) ? r.e.labelHeight : r.e.labelWidth) / 2 + 8 : 0;
      const d = CORRIDOR * (k + 1) + room;
      const line =
        r.por === "izquierda"
          ? bounds.left - d
          : r.por === "derecha"
            ? bounds.right + d
            : r.por === "arriba"
              ? bounds.top - d
              : bounds.bottom + d;
      pts = isV(r.por)
        ? [a, { x: a.x, y: line }, { x: b.x, y: line }, b]
        : [a, { x: line, y: a.y }, { x: line, y: b.y }, b];
    } else if (isV(r.sale) && isV(r.entra)) {
      if (r.sale === r.entra) {
        const y = r.sale === "arriba" ? Math.min(a.y, b.y) - STUB : Math.max(a.y, b.y) + STUB;
        pts = [a, { x: a.x, y }, { x: b.x, y }, b];
      } else {
        const m = (a.y + b.y) / 2;
        pts = Math.abs(a.x - b.x) < 1 ? [a, b] : [a, { x: a.x, y: m }, { x: b.x, y: m }, b];
      }
    } else if (!isV(r.sale) && !isV(r.entra)) {
      if (r.sale === r.entra) {
        const x = r.sale === "izquierda" ? Math.min(a.x, b.x) - STUB : Math.max(a.x, b.x) + STUB;
        pts = [a, { x, y: a.y }, { x, y: b.y }, b];
      } else {
        const m = (a.x + b.x) / 2;
        pts = Math.abs(a.y - b.y) < 1 ? [a, b] : [a, { x: m, y: a.y }, { x: m, y: b.y }, b];
      }
    } else if (isV(r.sale)) {
      pts = [a, { x: a.x, y: b.y }, b];
    } else {
      pts = [a, { x: b.x, y: a.y }, b];
    }
    // Ends on the real border of round and pointed shapes.
    const from = node.get(r.e.from);
    const to = node.get(r.e.to);
    if (from && pts.length > 1) pts[0] = toBorder(pts[0]!, pts[1]!, r.p, from);
    if (to && pts.length > 1) pts[pts.length - 1] = toBorder(pts.at(-1)!, pts.at(-2)!, r.q, to);
    pts = pts.filter(
      (p, i) => i === 0 || Math.abs(p.x - pts[i - 1]!.x) + Math.abs(p.y - pts[i - 1]!.y) > 0.5,
    );
    // The label in the middle of the longest stretch (before a middle point is added).
    let best = 0;
    for (let i = 1; i < pts.length - 1; i++)
      if (dist(pts[i]!, pts[i + 1]!) > dist(pts[best]!, pts[best + 1]!)) best = i;
    const label = {
      x: (pts[best]!.x + pts[best + 1]!.x) / 2,
      y: (pts[best]!.y + pts[best + 1]!.y) / 2,
    };
    if (pts.length < 3) {
      const [p, q] = [pts[0]!, pts.at(-1)!];
      pts = [p, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, q];
    }
    extra.push(...pts);
    if (r.e.label)
      extra.push(
        { x: label.x - r.e.labelWidth / 2, y: label.y - r.e.labelHeight / 2 },
        { x: label.x + r.e.labelWidth / 2, y: label.y + r.e.labelHeight / 2 },
      );
    edges[r.e.id] = {
      points: pts,
      exact: true,
      curve: "rounded",
      ...(r.e.label ? { label } : {}),
    };
  }

  const xs = [...all.flatMap((b) => [b.x - b.w / 2, b.x + b.w / 2]), ...extra.map((p) => p.x)];
  const ys = [...all.flatMap((b) => [b.y - b.h / 2, b.y + b.h / 2]), ...extra.map((p) => p.y)];
  return {
    engine: "boceto",
    nodes: Object.fromEntries(
      [...boxes].filter(([id]) => node.has(id)).map(([id, b]) => [id, { x: b.x, y: b.y }]),
    ),
    clusters,
    edges,
    labelShift,
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  };
}

const dist = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);

function groupBy<T>(items: T[], key: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of items) m.set(key(x), [...(m.get(key(x)) ?? []), x]);
  return m;
}
