// Prototype of path B2 (docs/IDEACION_IA_ESTRUCTURA_Y_OPTIMIZADOR.md, §3): a local search over
// sketches. It starts from the drawing the smart layout chooses today, read as a sketch (each
// node on a row and a column), and tries small moves: line a node up with a neighbour, centre a
// parent over its children, swap two siblings, split a long row, send an edge along a corridor.
// Each sketch is planned by the sketch realizer (../techo/boceto.mts) and scored in Node on the
// plan, with the criterion's measures; no move is kept unless it scores better.
import { planSketch, type Side, type Sketch } from "../techo/boceto.mts";
import type { LayoutPlan, MeasuredGraph } from "../../../src/render/mermaid-compose/types.ts";
import { MIN_SCALE } from "../../../src/render/mermaid-score.ts";

export interface Fit {
  width: number;
  height: number;
}

/** A node of a drawing: centre and size, in the drawing's user space. */
export interface Placed {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Shapes Mermaid draws at the width the plan gives (as the realizer). */
const RECT = new Set(["squareRect", "rect", "round", "rounded", "roundedRect"]);
/** Centres closer than this are on one row or column of the sketch. */
const SNAP = 12;

/** Ranks of a coordinate: values within SNAP of the previous one share a rank. */
function ranks(values: { id: string; v: number }[]): Map<string, number> {
  const out = new Map<string, number>();
  let rank = 0;
  let last = -Infinity;
  for (const { id, v } of [...values].sort((a, b) => a.v - b.v)) {
    if (v - last > SNAP) rank++;
    last = v;
    out.set(id, rank);
  }
  return out;
}

/** The sketch of a drawing: each node on the row and column of its centre. */
export function sketchOf(nodes: Placed[]): Sketch {
  const rows = ranks(nodes.map((n) => ({ id: n.id, v: n.y })));
  const cols = ranks(nodes.map((n) => ({ id: n.id, v: n.x })));
  return {
    nodos: Object.fromEntries(nodes.map((n) => [n.id, [rows.get(n.id)!, cols.get(n.id)!]])),
  };
}

/** Main axis of a graph: 0 (rows) for TB/BT, 1 (columns) for LR/RL. */
export const mainAxis = (g: MeasuredGraph): 0 | 1 => (/^(LR|RL)$/i.test(g.direction) ? 1 : 0);

/**
 * Boxes of one width, and of one height in each row (as 2.20.0 does), unless the sketch says
 * `natural` (a move of the search, for when equal widths cost too much print).
 */
export function withEqualSizes(g: MeasuredGraph, s: Sketch & { natural?: boolean }): Sketch {
  if (s.natural) return s;
  const rects = g.nodes.filter((n) => RECT.has(n.shape)).map((n) => n.id);
  const byRow = new Map<number, string[]>();
  for (const id of rects) {
    const r = s.nodos[id]![0];
    byRow.set(r, [...(byRow.get(r) ?? []), id]);
  }
  return {
    ...s,
    mismo_ancho: rects.length > 1 ? [rects] : [],
    mismo_alto: [...byRow.values()].filter((r) => r.length > 1),
  };
}

export interface PlanScore {
  scale: number;
  printedHeight: number;
  grid: number;
  balance: number;
  economy: number;
  overlaps: number;
  through: number;
  labelHits: number;
  /** One number to climb: hard conditions first, then grid, economy, balance and legibility. */
  value: number;
}

const groups = (values: number[]) => {
  let n = 0;
  let last = -Infinity;
  for (const v of [...values].sort((a, b) => a - b)) {
    if (v - last >= 2) n++;
    last = v;
  }
  return n;
};

/** The criterion's measures, taken on a plan instead of the drawing (render/mermaid-score.ts). */
export function scorePlan(g: MeasuredGraph, plan: LayoutPlan, fit: Fit): PlanScore {
  const scale = Math.min(1, fit.width / plan.width, fit.height / plan.height);
  const printedHeight = plan.height * scale;
  const box = new Map(
    g.nodes.map((n) => {
      const p = plan.nodes[n.id]!;
      const s = plan.sizes?.[n.id];
      const w = s?.width || n.width;
      const h = s?.height || n.height;
      return [n.id, { x0: p.x - w / 2, x1: p.x + w / 2, y0: p.y - h / 2, y1: p.y + h / 2 }];
    }),
  );
  const ids = [...box.keys()];
  const cx = (id: string) => (box.get(id)!.x0 + box.get(id)!.x1) / 2;
  const cy = (id: string) => (box.get(id)!.y0 + box.get(id)!.y1) / 2;
  const grid =
    ids.length > 1 ? -(groups(ids.map(cx)) + groups(ids.map(cy)) - 2) / (2 * (ids.length - 1)) : 0;
  let overlaps = 0;
  for (const [i, a] of ids.entries())
    for (const b of ids.slice(i + 1)) {
      const [p, q] = [box.get(a)!, box.get(b)!];
      if (p.x0 + 1 < q.x1 && q.x0 + 1 < p.x1 && p.y0 + 1 < q.y1 && q.y0 + 1 < p.y1) overlaps++;
    }
  // Frames: one never overlaps another it does not hold, nor a node it does not hold.
  const frame = new Map(
    Object.entries(plan.clusters).map(([id, c]) => [
      id,
      {
        x0: c.x - c.width / 2,
        x1: c.x + c.width / 2,
        y0: c.y - c.height / 2,
        y1: c.y + c.height / 2,
      },
    ]),
  );
  const parentOf = new Map<string, string | undefined>([
    ...g.nodes.map((n) => [n.id, n.parentId] as const),
    ...g.clusters.map((c) => [c.id, c.parentId] as const),
  ]);
  const within = (id: string, cid: string) => {
    for (let p = parentOf.get(id); p; p = parentOf.get(p)) if (p === cid) return true;
    return false;
  };
  const cut = (p: { x0: number; x1: number; y0: number; y1: number }, q: typeof p) =>
    p.x0 + 1 < q.x1 && q.x0 + 1 < p.x1 && p.y0 + 1 < q.y1 && q.y0 + 1 < p.y1;
  const frames = [...frame.keys()];
  for (const [i, a] of frames.entries())
    for (const b of frames.slice(i + 1))
      if (!within(a, b) && !within(b, a) && cut(frame.get(a)!, frame.get(b)!)) overlaps++;
  for (const cid of frames)
    for (const id of ids) if (!within(id, cid) && cut(box.get(id)!, frame.get(cid)!)) overlaps++;
  let through = 0;
  for (const e of g.edges) {
    const pts = plan.edges[e.id]?.points ?? [];
    const others = ids.filter((id) => id !== e.from && id !== e.to).map((id) => box.get(id)!);
    let hit = false;
    for (let k = 0; k < pts.length - 1 && !hit; k++) {
      const [a, b] = [pts[k]!, pts[k + 1]!];
      const n = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 5));
      for (let t = 0; t <= n && !hit; t++) {
        const x = a.x + ((b.x - a.x) * t) / n;
        const y = a.y + ((b.y - a.y) * t) / n;
        hit = others.some((o) => x > o.x0 + 4 && x < o.x1 - 4 && y > o.y0 + 4 && y < o.y1 - 4);
      }
    }
    if (hit) through++;
  }
  // Balance: each parent centred over its children across the main axis.
  const vertical = mainAxis(g) === 0;
  const along = (id: string) => (vertical ? cy(id) : cx(id));
  const across = (id: string) => (vertical ? cx(id) : cy(id));
  const extent = vertical ? plan.width : plan.height;
  const offsets: number[] = [];
  for (const id of ids) {
    const kids = g.edges
      .filter((e) => e.from === id && box.has(e.to) && along(e.to) - along(id) > 10)
      .map((e) => across(e.to));
    if (!kids.length) continue;
    offsets.push(Math.abs(across(id) - (Math.min(...kids) + Math.max(...kids)) / 2) / extent);
  }
  const balance = -(offsets.length ? offsets.reduce((s, v) => s + v, 0) / offsets.length : 0);
  const economy = -printedHeight / fit.height;
  // Labels that touch a node or another label (part of the criterion's clean exits).
  const labels = g.edges
    .filter((e) => e.label && plan.edges[e.id]?.label)
    .map((e) => {
      const c = plan.edges[e.id]!.label!;
      return {
        x0: c.x - e.labelWidth / 2,
        x1: c.x + e.labelWidth / 2,
        y0: c.y - e.labelHeight / 2,
        y1: c.y + e.labelHeight / 2,
      };
    });
  type R = { x0: number; x1: number; y0: number; y1: number };
  const touch = (p: R, q: R, pad: number) =>
    p.x0 + pad < q.x1 && q.x0 + pad < p.x1 && p.y0 + pad < q.y1 && q.y0 + pad < p.y1;
  let labelHits = 0;
  for (const [i, l] of labels.entries()) {
    if (labels.slice(i + 1).some((o) => touch(l, o, 1))) labelHits++;
    if (ids.some((id) => touch(l, box.get(id)!, 2))) labelHits++;
  }
  const hard =
    100 * overlaps + 10 * through + (scale < MIN_SCALE ? 10 + 100 * (MIN_SCALE - scale) : 0);
  // Legibility weighs more than in the criterion: a smaller print also makes a shorter drawing,
  // which economy alone would reward.
  const value = -hard + 3 * grid + economy + balance + 2 * Math.log(scale) - 0.5 * labelHits;
  return { scale, printedHeight, grid, balance, economy, overlaps, through, labelHits, value };
}

/** Plan a sketch, or undefined when the realizer cannot. */
export function realize(
  g: MeasuredGraph,
  sketch: Sketch,
  labelShift: number,
): LayoutPlan | undefined {
  try {
    return planSketch(g, withEqualSizes(g, sketch), labelShift);
  } catch {
    return undefined;
  }
}

const clone = (s: Sketch): Sketch => JSON.parse(JSON.stringify(s)) as Sketch;

/**
 * The moves from a sketch. Every edge keeps its sense along the main axis (a step down stays
 * down), so the flow reads the same way; two nodes never share a cell.
 */
export function moves(g: MeasuredGraph, s: Sketch, start: Sketch): Sketch[] {
  const k = mainAxis(g);
  const other = k === 0 ? 1 : 0;
  const ids = g.nodes.map((n) => n.id);
  const sense = (sk: Sketch, from: string, to: string) =>
    Math.sign(sk.nodos[to]![k] - sk.nodos[from]![k]);
  const valid = (c: Sketch) => {
    const cells = new Set<string>();
    for (const id of ids) {
      const key = c.nodos[id]!.join(",");
      if (cells.has(key)) return false;
      cells.add(key);
    }
    return g.edges.every((e) => {
      if (!c.nodos[e.from] || !c.nodos[e.to]) return true;
      const was = sense(start, e.from, e.to);
      return was === 0 || sense(c, e.from, e.to) === was;
    });
  };
  const out: Sketch[] = [];
  const push = (c: Sketch) => {
    if (valid(c)) out.push(c);
  };
  const neighbours = (id: string) => [
    ...g.edges.filter((e) => e.from === id).map((e) => e.to),
    ...g.edges.filter((e) => e.to === id).map((e) => e.from),
  ];
  for (const id of ids) {
    // Line up with a neighbour across the main axis.
    for (const n of neighbours(id)) {
      if (!s.nodos[n]) continue;
      const c = clone(s);
      c.nodos[id]![other] = s.nodos[n]![other];
      push(c);
    }
    // Centre over (or beside) its children.
    const kids = g.edges
      .filter((e) => e.from === id && s.nodos[e.to] && sense(s, id, e.to) > 0)
      .map((e) => s.nodos[e.to]![other]);
    if (kids.length > 1) {
      const c = clone(s);
      c.nodos[id]![other] = Math.round(((Math.min(...kids) + Math.max(...kids)) / 2) * 2) / 2;
      push(c);
    }
    // One step across the main axis.
    for (const d of [-1, 1]) {
      const c = clone(s);
      c.nodos[id]![other] += d;
      push(c);
    }
  }
  // Swap two nodes of one rank.
  for (const [i, a] of ids.entries())
    for (const b of ids.slice(i + 1)) {
      if (s.nodos[a]![k] !== s.nodos[b]![k]) continue;
      const c = clone(s);
      [c.nodos[a]![other], c.nodos[b]![other]] = [s.nodos[b]![other], s.nodos[a]![other]];
      push(c);
    }
  // Split a long rank (four nodes or more): its second half one rank further, and every rank
  // after it one more.
  const byRank = new Map<number, string[]>();
  for (const id of ids) byRank.set(s.nodos[id]![k], [...(byRank.get(s.nodos[id]![k]) ?? []), id]);
  for (const [r, members] of byRank) {
    if (members.length < 4) continue;
    const sorted = [...members].sort((a, b) => s.nodos[a]![other] - s.nodos[b]![other]);
    const half = sorted.slice(Math.ceil(sorted.length / 2));
    const c = clone(s);
    for (const id of ids) if (c.nodos[id]![k] > r) c.nodos[id]![k] += 1;
    const first = c.nodos[sorted[0]!]![other];
    for (const [j, id] of half.entries()) {
      c.nodos[id]![k] = r + 1;
      c.nodos[id]![other] = first + j;
    }
    // A split rank is new: its edges' sense is checked against the split, not the start.
    if (new Set(ids.map((id) => c.nodos[id]!.join(","))).size === ids.length) out.push(c);
  }
  // Boxes of one size, or each as its label needs.
  {
    const c = clone(s) as Sketch & { natural?: boolean };
    c.natural = !(s as { natural?: boolean }).natural;
    out.push(c);
  }
  // An edge against the flow, or one that skips ranks, along a corridor on either side.
  const sides: Side[] = k === 0 ? ["derecha", "izquierda"] : ["abajo", "arriba"];
  for (const e of g.edges) {
    if (!s.nodos[e.from] || !s.nodos[e.to]) continue;
    const span = s.nodos[e.to]![k] - s.nodos[e.from]![k];
    if (span > 1 || span < 0)
      for (const side of sides) {
        const key = `${e.from}>${e.to}`;
        if (s.rutas?.[key]?.por === side) continue;
        const c = clone(s);
        c.rutas = { ...(c.rutas ?? {}), [key]: { sale: side, entra: side, por: side } };
        out.push(c);
      }
  }
  return out;
}

export interface Search {
  sketch: Sketch;
  plan: LayoutPlan;
  score: PlanScore;
  start: PlanScore;
  steps: number;
  tried: number;
}

/** Climb from `start`: the best move each step, while it scores better and the budget lasts. */
export function optimize(
  g: MeasuredGraph,
  start: Sketch,
  fit: Fit,
  labelShift: number,
  budget = 2000,
): Search | undefined {
  const plan0 = realize(g, start, labelShift);
  if (!plan0) return undefined;
  let best = { sketch: start, plan: plan0, score: scorePlan(g, plan0, fit) };
  const first = best.score;
  const seen = new Set([JSON.stringify(start)]);
  let tried = 0;
  let steps = 0;
  for (;;) {
    let next: typeof best | undefined;
    for (const c of moves(g, best.sketch, start)) {
      const key = JSON.stringify(c);
      if (seen.has(key)) continue;
      seen.add(key);
      if (++tried > budget) break;
      const plan = realize(g, c, labelShift);
      if (!plan) continue;
      const score = scorePlan(g, plan, fit);
      if (score.value > (next ?? best).score.value + 1e-6) next = { sketch: c, plan, score };
    }
    if (!next || tried > budget) {
      if (next) best = next;
      break;
    }
    best = next;
    steps++;
  }
  return { ...best, start: first, steps, tried };
}
