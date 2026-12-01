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
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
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
  rutas?: Record<string, { sale?: Side; entra?: Side; por?: Side; forma?: "recta" }>;
  mismo_ancho?: string[][];
  /** Groups of boxes as tall as the tallest of them. */
  mismo_alto?: string[][];
  /**
   * Boxes that span several columns, { id: [first column, last column] }, or as wide as a
   * frame, { id: "frame id" }.
   */
  abarca?: Record<string, [number, number] | string>;
}

const COL_GAP = 48;
/** Least distance between consecutive columns, so that an empty column still spaces. */
const COL_STEP_MIN = 40;
/** Shapes Mermaid draws at the width the plan gives. */
const RECT = new Set(["squareRect", "rect", "round", "rounded", "roundedRect"]);
/** Round shapes; one holding a short sign ("+") is drawn small. */
const ROUND = new Set(["circle", "circ", "doublecircle", "dbl-circ"]);
/** Size asked of Mermaid for a small round sign, and the size it then draws (about). */
const SMALL_ROUND_ASKED = 40;
const SMALL_ROUND_DRAWN = 86;
/** Width added to a group asked to be equally wide (see mismo_ancho). */
const EQUAL_MARGIN = 32;
const ROW_GAP = 56;
const FRAME_PAD = 16;
const STUB = 24;
const CORRIDOR = 28;
/** Distance between the levels of elbows into the same side of a box. */
const LEVEL_GAP = 10;

interface Box extends Point {
  w: number;
  h: number;
}

/**
 * The plan of a sketch. `drawn`: the sizes in `g` are those Mermaid drew in a first pass, so
 * an equal-width group needs no extra margin and small round signs keep their drawn size.
 */
export function planSketch(
  g: MeasuredGraph,
  sketch: Sketch,
  labelShift: number,
  drawn = false,
  /** How much wider than asked Mermaid drew each box last time (it pads long labels). */
  bias: Record<string, number> = {},
): LayoutPlan {
  const node = new Map(g.nodes.map((n) => [n.id, n]));
  const missing = g.nodes.filter((n) => !sketch.nodos[n.id]).map((n) => n.id);
  if (missing.length) throw new Error(`sketch misses ${missing.join(", ")}`);
  const framed = g.clusters.length > 0;

  // Sizes: as measured, except equal widths asked for and small round signs (a "+" in a
  // circle); Mermaid draws its rectangles at the width the plan gives (plan.sizes).
  const dims = new Map(g.nodes.map((n) => [n.id, { w: n.width, h: n.height }]));
  const sizes: NonNullable<LayoutPlan["sizes"]> = {};
  for (const n of g.nodes)
    if (ROUND.has(n.shape) && n.label.replace(/<[^>]*>/g, "").trim().length <= 3) {
      if (!drawn) dims.set(n.id, { w: SMALL_ROUND_DRAWN, h: SMALL_ROUND_DRAWN });
      sizes[n.id] = { width: SMALL_ROUND_ASKED, height: SMALL_ROUND_ASKED };
    }
  // Mermaid may draw a rectangle wider than measured once it is given a width (it wraps the
  // label again): asking a margin more keeps the group really equal.
  for (const group of sketch.mismo_ancho ?? []) {
    const ids = group.filter((id) => RECT.has(node.get(id)?.shape ?? ""));
    const w = Math.max(...ids.map((id) => dims.get(id)!.w)) + (drawn ? 0 : EQUAL_MARGIN);
    for (const id of ids) dims.get(id)!.w = w;
  }
  for (const group of sketch.mismo_alto ?? []) {
    const ids = group.filter((id) => RECT.has(node.get(id)?.shape ?? ""));
    const h = Math.max(...ids.map((id) => dims.get(id)!.h));
    for (const id of ids) dims.get(id)!.h = h;
  }
  // Only the height asked for is fixed; otherwise Mermaid sets it from the label at the new
  // width (a box made wider needs fewer lines).
  const tall = new Set((sketch.mismo_alto ?? []).flat());
  for (const id of new Set([...(sketch.mismo_ancho ?? []), ...(sketch.mismo_alto ?? [])].flat()))
    if (RECT.has(node.get(id)?.shape ?? ""))
      sizes[id] = {
        width: dims.get(id)!.w - (bias[id] ?? 0),
        height: tall.has(id) ? dims.get(id)!.h : 0,
      };

  // Grid: integer rows and columns get the size of their largest node; halves sit between.
  const cells = Object.entries(sketch.nodos).filter(([id]) => node.has(id));
  const span = (k: 0 | 1) => {
    const v = cells.map(([, p]) => p[k]);
    return [Math.floor(Math.min(...v)), Math.ceil(Math.max(...v))] as const;
  };
  // A frame whose nodes all sit in one column makes the column as wide as its title.
  const titleOfColumn = new Map<number, number>();
  for (const c of g.clusters) {
    const cols = new Set(
      g.nodes
        .filter((n) => n.parentId === c.id && sketch.nodos[n.id])
        .map((n) => sketch.nodos[n.id]![1]),
    );
    if (cols.size === 1) {
      const col = [...cols][0]!;
      titleOfColumn.set(col, Math.max(titleOfColumn.get(col) ?? 0, c.titleWidth));
    }
  }
  const size = (k: 0 | 1, i: number) =>
    Math.max(
      0,
      k === 1 ? (titleOfColumn.get(i) ?? 0) : 0,
      ...cells
        .filter(([, p]) => p[k] === i)
        .map(([id]) => (k === 0 ? dims.get(id)!.h : dims.get(id)!.w)),
    );
  /** Gap after row/column i: room for the labels of the edges that cross it. */
  const gapAfter = (k: 0 | 1, i: number) => {
    let gap = k === 0 ? ROW_GAP : COL_GAP;
    // Room for a frame's border (and the next one's title) only where a frame ends or begins:
    // rows inside frames that sit side by side need none.
    if (framed && boundaries(k).has(i)) gap += 2 * FRAME_PAD + 24;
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
  /** Rows (or columns) after which some frame ends or before which some frame begins. */
  function boundaries(k: 0 | 1): Set<number> {
    const out = new Set<number>();
    for (const c of g.clusters) {
      const vs = cells
        .filter(([id]) => {
          for (let p = node.get(id)?.parentId; p; p = g.clusters.find((x) => x.id === p)?.parentId)
            if (p === c.id) return true;
          return false;
        })
        .map(([, p]) => p[k]);
      if (!vs.length) continue;
      out.add(Math.ceil(Math.max(...vs)));
      out.add(Math.floor(Math.min(...vs)) - 1);
    }
    // Nodes outside every frame next to framed ones count as a boundary too.
    for (const [id, p] of cells)
      if (!node.get(id)?.parentId) {
        out.add(Math.ceil(p[k]));
        out.add(Math.floor(p[k]) - 1);
      }
    return out;
  }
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
  const xOf = columns();

  /**
   * Column centres from constraints between boxes that share a row band (rows less than one
   * apart): each pair as far apart as their half widths, the gap and the label of an edge
   * between them need. A wide box does not push columns it shares no row with (the author, on
   * d30), and boxes two columns apart in one row still keep clear (d73). Halves sit midway.
   */
  function columns(): (v: number) => number {
    const [lo, hi] = span(1);
    const x = new Map<number, number>();
    for (let c = lo; c <= hi; c++) x.set(c, (c - lo) * COL_STEP_MIN);
    const at = (v: number) => {
      const f = Math.floor(v);
      const c = Math.ceil(v);
      return f === c ? x.get(f)! : x.get(f)! + (x.get(c)! - x.get(f)!) * (v - f);
    };
    const frameOf = (id: string) => {
      let p = node.get(id)?.parentId;
      while (p && g.clusters.find((k) => k.id === p)?.parentId)
        p = g.clusters.find((k) => k.id === p)!.parentId;
      return p ?? "";
    };
    const widthOf = (id: string, c: number) =>
      Math.max(dims.get(id)!.w, Number.isInteger(c) ? (titleOfColumn.get(c) ?? 0) : 0);
    const free = cells.filter(([id]) => !Array.isArray(sketch.abarca?.[id]));
    const pairs: { ci: number; cj: number; need: number }[] = [];
    for (const [i, [a, pa]] of free.entries())
      for (const [b, pb] of free.slice(i + 1)) {
        if (Math.abs(pa[0] - pb[0]) >= 1 || Math.abs(pa[1] - pb[1]) < 1e-9) continue;
        const [l, r] =
          pa[1] < pb[1]
            ? ([
                [a, pa],
                [b, pb],
              ] as const)
            : ([
                [b, pb],
                [a, pa],
              ] as const);
        let gap = COL_GAP;
        if (framed && frameOf(l[0]) !== frameOf(r[0])) gap += 2 * FRAME_PAD + 24;
        for (const e of g.edges)
          if (e.label && ((e.from === a && e.to === b) || (e.from === b && e.to === a)))
            gap = Math.max(gap, e.labelWidth + 2 * STUB);
        pairs.push({
          ci: l[1][1],
          cj: r[1][1],
          need: (widthOf(l[0], l[1][1]) + widthOf(r[0], r[1][1])) / 2 + gap,
        });
      }
    // A box spanning columns keeps clear of the boxes beside its first and last columns.
    for (const [id, spanCols] of Object.entries(sketch.abarca ?? {})) {
      const p = sketch.nodos[id];
      if (!Array.isArray(spanCols) || !p) continue;
      const [c1, c2] = spanCols;
      for (const [o, po] of free) {
        if (o === id || Math.abs(po[0] - p[0]) >= 1) continue;
        const gap = COL_GAP + (framed && frameOf(o) !== frameOf(id) ? 2 * FRAME_PAD + 24 : 0);
        if (po[1] > c2)
          pairs.push({ ci: c2, cj: po[1], need: size(1, c2) / 2 + widthOf(o, po[1]) / 2 + gap });
        else if (po[1] < c1)
          pairs.push({ ci: po[1], cj: c1, need: widthOf(o, po[1]) / 2 + size(1, c1) / 2 + gap });
      }
    }
    // Columns only ever move right, so a few sweeps settle every constraint.
    for (let sweep = 0; sweep < 200; sweep++) {
      let moved = false;
      for (const { ci, cj, need } of pairs) {
        const have = at(cj) - at(ci);
        if (have >= need - 0.01) continue;
        // Shifting every column right of ci moves cj by 1 (or 1/2 for a half whose left
        // column is not shifted) and ci by 1/2 when ci is a half.
        const dj = Math.floor(cj) > ci ? 1 : 0.5;
        const di = Number.isInteger(ci) ? 0 : 0.5;
        const shift = (need - have) / (dj - di);
        for (const c of x.keys()) if (c > ci) x.set(c, x.get(c)! + shift);
        moved = true;
      }
      if (!moved) break;
    }
    return at;
  }
  const boxes = new Map<string, Box>();
  for (const [id, [r, c]] of cells) {
    const d = dims.get(id)!;
    boxes.set(id, { x: xOf(c), y: yOf(r), w: d.w, h: d.h });
  }
  // Boxes that span columns: from the left edge of the first to the right edge of the last.
  for (const [id, span] of Object.entries(sketch.abarca ?? {})) {
    const b = boxes.get(id);
    if (!b || !RECT.has(node.get(id)!.shape) || !Array.isArray(span)) continue;
    const [c1, c2] = span;
    const left = xOf(c1) - size(1, c1) / 2;
    const right = xOf(c2) + size(1, c2) / 2;
    b.x = (left + right) / 2;
    b.w = Math.max(b.w, right - left);
    sizes[id] = { width: b.w - (bias[id] ?? 0), height: 0 };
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
  }
  // Top-level frames read as one block: side by side they share top and bottom, stacked they
  // share left and right (the author, on the first sample of sketches).
  const tops = g.clusters.filter((c) => !c.parentId && boxes.has(c.id)).map((c) => c.id);
  const edgesOf = (b: Box) => ({
    x0: b.x - b.w / 2,
    x1: b.x + b.w / 2,
    y0: b.y - b.h / 2,
    y1: b.y + b.h / 2,
  });
  for (let changed = true, guard = 0; changed && guard < 10; guard++) {
    changed = false;
    for (const [i, a] of tops.entries())
      for (const b of tops.slice(i + 1)) {
        const [p, q] = [edgesOf(boxes.get(a)!), edgesOf(boxes.get(b)!)];
        // Neighbours only: overlapping over more than half of the smaller frame.
        const shareY =
          (Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0)) / Math.min(p.y1 - p.y0, q.y1 - q.y0);
        const shareX =
          (Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0)) / Math.min(p.x1 - p.x0, q.x1 - q.x0);
        const overlapY = shareY > 0.5;
        const overlapX = shareX > 0.5;
        const apartX = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) <= 1;
        const apartY = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0) <= 1;
        let next: [typeof p, typeof q] | undefined;
        if (overlapY && apartX && (Math.abs(p.y0 - q.y0) > 0.5 || Math.abs(p.y1 - q.y1) > 0.5)) {
          const [y0, y1] = [Math.min(p.y0, q.y0), Math.max(p.y1, q.y1)];
          next = [
            { ...p, y0, y1 },
            { ...q, y0, y1 },
          ];
        } else if (
          overlapX &&
          apartY &&
          (Math.abs(p.x0 - q.x0) > 0.5 || Math.abs(p.x1 - q.x1) > 0.5)
        ) {
          const [x0, x1] = [Math.min(p.x0, q.x0), Math.max(p.x1, q.x1)];
          next = [
            { ...p, x0, x1 },
            { ...q, x0, x1 },
          ];
        }
        // Never at the cost of running into another frame.
        if (
          next &&
          tops.some((o) => {
            if (o === a || o === b) return false;
            const r = edgesOf(boxes.get(o)!);
            return next!.some(
              (e) =>
                Math.min(e.x1, r.x1) - Math.max(e.x0, r.x0) > 1 &&
                Math.min(e.y1, r.y1) - Math.max(e.y0, r.y0) > 1,
            );
          })
        )
          next = undefined;
        if (!next) continue;
        changed = true;
        for (const [id, e] of [
          [a, next[0]],
          [b, next[1]],
        ] as const)
          boxes.set(id, {
            x: (e.x0 + e.x1) / 2,
            y: (e.y0 + e.y1) / 2,
            w: e.x1 - e.x0,
            h: e.y1 - e.y0,
          });
      }
  }
  for (const c of g.clusters) {
    const box = boxes.get(c.id);
    if (box) clusters[c.id] = { x: box.x, y: box.y, width: box.w, height: box.h };
  }
  // Boxes as wide as a frame: { id: "frame" } (the author, on d57).
  for (const [id, span] of Object.entries(sketch.abarca ?? {})) {
    const b = boxes.get(id);
    const f = typeof span === "string" ? boxes.get(span) : undefined;
    if (!b || !f || !RECT.has(node.get(id)!.shape)) continue;
    b.x = f.x;
    b.w = Math.max(b.w, f.w);
    sizes[id] = { width: b.w - (bias[id] ?? 0), height: 0 };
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
    // Different rows of the sketch: down and in from the top; the same row: sideways.
    const [ra, rb] = [sketch.nodos[e.from], sketch.nodos[e.to]];
    const [s1, s2]: [Side, Side] =
      ra && rb && Math.abs(ra[0] - rb[0]) >= 1
        ? ra[0] < rb[0]
          ? ["abajo", "arriba"]
          : ["arriba", "abajo"]
        : ra && rb && Math.abs(ra[1] - rb[1]) >= 0.5
          ? ra[1] < rb[1]
            ? ["derecha", "izquierda"]
            : ["izquierda", "derecha"]
          : facing(p, q);
    return {
      e,
      p,
      q,
      sale: rule.sale ?? s1,
      entra: rule.entra ?? s2,
      por: rule.por,
      forma: rule.forma,
      explicit: rule.sale !== undefined || rule.entra !== undefined,
    };
  });
  // One point per edge end on each side, spread along it in the order of the other ends.
  const ends: End[] = routes.flatMap((r) => [
    { edge: r.e.id, id: r.e.from, side: r.sale, toward: r.q },
    { edge: r.e.id, id: r.e.to, side: r.entra, toward: r.p },
  ]);
  const portOf = new Map<string, Point>();
  const endsOn = new Map<string, number>();
  for (const x of ends) endsOn.set(`${x.id}|${x.side}`, (endsOn.get(`${x.id}|${x.side}`) ?? 0) + 1);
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

  const isV = (s: Side) => s === "arriba" || s === "abajo";
  // Elbows into one side of a box, or out of one, each at its own level, so their horizontal
  // stretches never run together.
  const levelOf = new Map<string, number>();
  for (const [, group] of groupBy(
    routes.filter((r) => isV(r.sale) && isV(r.entra) && r.sale !== r.entra),
    (r) => `${r.e.to}|${r.entra}`,
  )) {
    group.sort((u, v) => u.p.x - v.p.x);
    group.forEach((r, i) => levelOf.set(r.e.id, i - (group.length - 1) / 2));
  }
  const corridors = new Map<Side, number>();
  const edges: Record<string, PlannedEdge> = {};
  const extra: Point[] = [];
  for (const r of routes) {
    let a = portOf.get(`${r.e.id}|${r.e.from}|${r.sale}`)!;
    let b = portOf.get(`${r.e.id}|${r.e.to}|${r.entra}`)!;
    let pts: Point[];
    // Three or more arrows from one side fan out in straight lines: elbows on a shared level
    // ran together and were hard to follow (the author, on the first sample).
    const fan =
      (endsOn.get(`${r.e.from}|${r.sale}`) ?? 0) >= 3 ||
      (endsOn.get(`${r.e.to}|${r.entra}`) ?? 0) >= 3;
    const straight = r.forma === "recta" || (fan && !r.por && !r.explicit);
    if (straight) {
      // A straight line from a diamond or a circle starts on its real border, towards the
      // other end (a fan out of a decision).
      const from = node.get(r.e.from);
      const to = node.get(r.e.to);
      pts = [
        from && !RECT.has(from.shape) ? rayToBorder(r.p, b, from.shape) : a,
        to && !RECT.has(to.shape) ? rayToBorder(r.q, a, to.shape) : b,
      ];
    } else if (r.por) {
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
        // Straight down (or up) when one end lies over the other box: a port under each
        // source instead of elbows meeting on one level (the author, on d30).
        const inside = (x: number, box: Box) =>
          x > box.x - box.w / 2 + 8 && x < box.x + box.w / 2 - 8;
        if (Math.abs(a.x - b.x) >= 1 && inside(a.x, r.q)) b = { x: a.x, y: b.y };
        else if (Math.abs(a.x - b.x) >= 1 && inside(b.x, r.p)) a = { x: b.x, y: a.y };
        const k = levelOf.get(r.e.id) ?? 0;
        const m = (a.y + b.y) / 2 + k * LEVEL_GAP;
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
    if (pts.length < 2)
      pts = [
        portOf.get(`${r.e.id}|${r.e.from}|${r.sale}`)!,
        portOf.get(`${r.e.id}|${r.e.to}|${r.entra}`)!,
      ];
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
      curve: straight ? "linear" : "rounded",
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
    ...(Object.keys(sizes).length ? { sizes } : {}),
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  };
}

const dist = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);

/** Where a ray from a box's centre towards `toward` leaves a diamond or an ellipse. */
function rayToBorder(b: Box, toward: Point, shape: string): Point {
  const dx = toward.x - b.x;
  const dy = toward.y - b.y;
  const len = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / len, dy / len];
  const [hw, hh] = [b.w / 2, b.h / 2];
  const diamond = /diamond|question|decision|diam/.test(shape);
  const round = /circle|circ|ellipse/.test(shape);
  const t = diamond
    ? 1 / (Math.abs(ux) / hw + Math.abs(uy) / hh)
    : round
      ? 1 / Math.sqrt((ux / hw) ** 2 + (uy / hh) ** 2)
      : Math.min(
          Math.abs(ux) > 1e-9 ? hw / Math.abs(ux) : Infinity,
          Math.abs(uy) > 1e-9 ? hh / Math.abs(uy) : Infinity,
        );
  return { x: b.x + ux * t, y: b.y + uy * t };
}

function groupBy<T>(items: T[], key: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of items) m.set(key(x), [...(m.get(key(x)) ?? []), x]);
  return m;
}

/** Every sketch of the folder: bocetos.json and bocetos-*.json, merged (later files win). */
export function loadSketches(folder: string): Record<string, Sketch> {
  return Object.assign(
    {},
    ...readdirSync(folder)
      .filter((f) => /^bocetos(-.+)?\.json$/.test(f))
      .sort()
      .map((f) => JSON.parse(readFileSync(join(folder, f), "utf8")) as Record<string, Sketch>),
  );
}
