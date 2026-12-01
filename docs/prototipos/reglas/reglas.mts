// Prototype of path A with extended rules (docs/IDEACION_IA_ESTRUCTURA_Y_OPTIMIZADOR.md, §2):
// from a measured flowchart, the sketch its structure asks for, following the patterns the
// author described for 92 real diagrams (§2.7):
// - a cycle of every node: a triangle (3), the corners of a rectangle (4) or an oval on the grid;
// - otherwise ranks along the written direction, laid out as a tidy tree: a chain in one column
//   (or row), each parent centred over its children, a node where branches meet centred between
//   them, the sources of a convergence in a row over it;
// - edges that skip ranks over other nodes, and returns, along a corridor on either side;
// - nodes that many steps write to (a database, a log) in a lane of their own;
// - subgraphs as blocks, one after another along the flow, or side by side when the flow does
//   not run between them.
// The sketch is drawn by the sketch realizer (../techo/boceto.mts).
import { analyze } from "../../../src/render/mermaid-compose/analyze.ts";
import type { MeasuredGraph } from "../../../src/render/mermaid-compose/types.ts";
import type { Side, Sketch } from "../techo/boceto.mts";

/** Position along the flow (rank) and across it, in grid units. */
type At = { along: number; across: number };

export interface Proposal {
  sketch: Sketch;
  /** The pattern recognised, for the report. */
  pattern: string;
}

/** A tidy layout of some nodes: ranks by longest path, each parent centred over its children. */
function tidy(
  ids: string[],
  edges: { from: string; to: string; id: string }[],
  back: Set<string>,
  order: Map<string, number>,
): Map<string, At> {
  const inside = new Set(ids);
  const forward = edges.filter(
    (e) => inside.has(e.from) && inside.has(e.to) && !back.has(e.id) && e.from !== e.to,
  );
  const byOrder = (a: string, b: string) => order.get(a)! - order.get(b)!;
  const preds = (v: string) => forward.filter((e) => e.to === v).map((e) => e.from);
  const succs = (v: string) =>
    forward
      .filter((e) => e.from === v)
      .map((e) => e.to)
      .sort(byOrder);
  // Ranks: longest path from the sources.
  const rank = new Map<string, number>();
  const visit = (v: string, seen = new Set<string>()): number => {
    if (rank.has(v)) return rank.get(v)!;
    if (seen.has(v)) return 0;
    seen.add(v);
    const r = Math.max(0, ...preds(v).map((p) => visit(p, seen) + 1));
    rank.set(v, r);
    return r;
  };
  for (const v of ids) visit(v);
  // Tree: each node hangs from its first predecessor one rank up.
  const parent = new Map<string, string>();
  for (const v of [...ids].sort(byOrder)) {
    const p = preds(v)
      .filter((u) => rank.get(u) === rank.get(v)! - 1)
      .sort(byOrder)[0];
    if (p) parent.set(v, p);
  }
  const kids = (v: string) => succs(v).filter((w) => parent.get(w) === v);
  const across = new Map<string, number>();
  let next = 0;
  const place = (v: string): number => {
    const k = kids(v);
    if (!k.length) {
      across.set(v, next++);
      return across.get(v)!;
    }
    const xs = k.map(place);
    across.set(v, (Math.min(...xs) + Math.max(...xs)) / 2);
    return across.get(v)!;
  };
  for (const v of [...ids].sort(byOrder)) if (!parent.has(v) && !across.has(v)) place(v);
  // Where branches meet: centred between them, with the chain below it.
  const descendants = (v: string): string[] => kids(v).flatMap((k) => [k, ...descendants(k)]);
  for (const v of [...ids].sort((a, b) => rank.get(a)! - rank.get(b)!)) {
    const ps = preds(v);
    if (ps.length < 2 || kids(v).length > 1) continue;
    const xs = ps.map((p) => across.get(p)!);
    const target = (Math.min(...xs) + Math.max(...xs)) / 2;
    const delta = target - across.get(v)!;
    if (Math.abs(delta) < 1e-9) continue;
    const moved = [v, ...descendants(v)];
    const taken = (id: string, x: number) =>
      ids.some(
        (o) =>
          !moved.includes(o) && rank.get(o) === rank.get(id) && Math.abs(across.get(o)! - x) < 0.5,
      );
    if (moved.every((id) => !taken(id, across.get(id)! + delta)))
      for (const id of moved) across.set(id, across.get(id)! + delta);
  }
  return new Map(ids.map((v) => [v, { along: rank.get(v)!, across: across.get(v)! }]));
}

/** Two nodes never share a cell: later ones move one step across. */
function separate(at: Map<string, At>, order: Map<string, number>) {
  const ids = [...at.keys()].sort((a, b) => order.get(a)! - order.get(b)!);
  const cell = (p: At) => `${p.along}|${Math.round(p.across * 2)}`;
  const used = new Set<string>();
  for (const id of ids) {
    const p = at.get(id)!;
    while (used.has(cell(p))) p.across += 1;
    used.add(cell(p));
  }
}

/** The extent of a layout: number of ranks and of positions across. */
function extent(at: Map<string, At>) {
  const v = [...at.values()];
  return {
    along: Math.max(...v.map((p) => p.along)) - Math.min(...v.map((p) => p.along)) + 1,
    across: Math.max(...v.map((p) => p.across)) - Math.min(...v.map((p) => p.across)) + 1,
  };
}

const normalized = (at: Map<string, At>) => {
  const v = [...at.values()];
  const a0 = Math.min(...v.map((p) => p.along));
  const c0 = Math.min(...v.map((p) => p.across));
  return new Map([...at].map(([id, p]) => [id, { along: p.along - a0, across: p.across - c0 }]));
};

/** The sketch the structure of `g` asks for. */
export function proposeSketch(g: MeasuredGraph): Proposal {
  const a = analyze(g);
  const order = new Map(g.nodes.map((n) => [n.id, n.order]));
  const lr = /^(LR|RL)$/i.test(g.direction);
  const toCell = (p: At): [number, number] =>
    lr ? [p.across + 1, p.along + 1] : [p.along + 1, p.across + 1];
  const back = new Set(
    Object.entries(a.edgeKinds)
      .filter(([, k]) => k === "feedback")
      .map(([id]) => id),
  );

  // A cycle of every node.
  if (a.ring && a.ring.length === g.nodes.length && !g.clusters.length) {
    const r = a.ring;
    const k = r.length;
    const nodos: Sketch["nodos"] = {};
    if (k === 3) {
      nodos[r[0]!] = [1, 1.5];
      nodos[r[1]!] = [2, 2];
      nodos[r[2]!] = [2, 1];
    } else if (k === 4) {
      nodos[r[0]!] = [1, 1];
      nodos[r[1]!] = [1, 2];
      nodos[r[2]!] = [2, 2];
      nodos[r[3]!] = [2, 1];
    } else {
      // An oval: the first on top, down the right, up the left, one at the bottom if odd.
      const rest = r.slice(1);
      const side = Math.floor(rest.length / 2);
      const bottom = rest.length % 2 === 1;
      nodos[r[0]!] = [1, 1.5];
      rest.slice(0, side).forEach((id, i) => (nodos[id] = [i + 2, 2]));
      if (bottom) nodos[rest[side]!] = [side + 2, 1.5];
      rest.slice(side + (bottom ? 1 : 0)).forEach((id, i) => (nodos[id] = [side + 1 - i, 1]));
    }
    return { sketch: { nodos }, pattern: k === 4 ? "ciclo-rectángulo" : `ciclo-${k}` };
  }

  // Blocks: each top-level subgraph, and each node outside them.
  const top = (id: string): string => {
    let p =
      g.nodes.find((n) => n.id === id)?.parentId ?? g.clusters.find((c) => c.id === id)?.parentId;
    let last = id;
    while (p) {
      last = p;
      p = g.clusters.find((c) => c.id === p)?.parentId;
    }
    return last;
  };
  const sidecars = new Set(g.clusters.length ? [] : a.sidecars);
  const nodeIds = g.nodes.map((n) => n.id).filter((id) => !sidecars.has(id));
  const blockOf = new Map(nodeIds.map((id) => [id, top(id)]));
  const blocks = [...new Set(nodeIds.map((id) => blockOf.get(id)!))];
  const isCluster = new Set(g.clusters.map((c) => c.id));
  const edges = g.edges.map((e) => ({ from: e.from, to: e.to, id: e.id }));

  // Inside each block, a tidy layout of its nodes (nested subgraphs stay within it).
  const local = new Map<string, Map<string, At>>();
  for (const b of blocks) {
    const ids = nodeIds.filter((id) => blockOf.get(id) === b);
    const at = normalized(tidy(ids, edges, back, order));
    separate(at, order);
    local.set(b, at);
  }
  // Blocks themselves: ranked along the flow by the edges between them.
  const blockEdges = edges
    .map((e) => ({
      from: isCluster.has(e.from) ? top(e.from) : blockOf.get(e.from),
      to: isCluster.has(e.to) ? top(e.to) : blockOf.get(e.to),
      id: e.id,
    }))
    .filter(
      (e): e is { from: string; to: string; id: string } => !!e.from && !!e.to && e.from !== e.to,
    );
  const blockOrder = new Map(blocks.map((b, i) => [b, i]));
  const placedBlocks = normalized(tidy(blocks, blockEdges, back, blockOrder));
  separate(placedBlocks, blockOrder);
  // Offsets: each rank of blocks as deep as its deepest block; blocks of one rank side by side.
  const byRank = new Map<number, string[]>();
  for (const b of blocks) {
    const r = placedBlocks.get(b)!.along;
    byRank.set(r, [...(byRank.get(r) ?? []), b]);
  }
  const ranks = [...byRank.keys()].sort((x, y) => x - y);
  const at = new Map<string, At>();
  let along = 0;
  const widths = ranks.map((r) =>
    byRank
      .get(r)!
      .sort((x, y) => placedBlocks.get(x)!.across - placedBlocks.get(y)!.across)
      .reduce((s, b) => s + extent(local.get(b)!).across, 0),
  );
  const widest = Math.max(...widths);
  for (const [i, r] of ranks.entries()) {
    const row = byRank.get(r)!;
    let across = (widest - widths[i]!) / 2;
    for (const b of row) {
      const l = local.get(b)!;
      for (const [id, p] of l) at.set(id, { along: along + p.along, across: across + p.across });
      across += extent(l).across;
    }
    along += Math.max(...row.map((b) => extent(local.get(b)!).along));
  }
  // Sidecars: a lane of their own beside the flow, level with the steps that use them.
  const lane = Math.max(...[...at.values()].map((p) => p.across)) + 1;
  for (const s of [...sidecars].sort((x, y) => order.get(x)! - order.get(y)!)) {
    const users = edges
      .filter((e) => e.from === s || e.to === s)
      .map((e) => (e.from === s ? e.to : e.from))
      .filter((id) => at.has(id))
      .map((id) => at.get(id)!.along);
    const mid = users.length ? Math.round(users.reduce((x, y) => x + y, 0) / users.length) : 0;
    at.set(s, { along: mid, across: lane });
  }
  separate(at, order);

  // Corridors: returns on one side, edges that skip over other nodes on the other.
  const [backSide, skipSide]: Side[] = lr ? ["arriba", "abajo"] : ["derecha", "izquierda"];
  const rutas: NonNullable<Sketch["rutas"]> = {};
  for (const e of g.edges) {
    const [p, q] = [at.get(e.from), at.get(e.to)];
    if (!p || !q || e.from === e.to) continue;
    const key = `${e.from}>${e.to}`;
    if (back.has(e.id) || q.along < p.along) {
      rutas[key] = { sale: backSide, entra: backSide, por: backSide };
      continue;
    }
    const [lo, hi] = [Math.min(p.across, q.across), Math.max(p.across, q.across)];
    const between = [...at].some(
      ([id, o]) =>
        id !== e.from &&
        id !== e.to &&
        o.along > p.along &&
        o.along < q.along &&
        o.across >= lo - 0.5 &&
        o.across <= hi + 0.5,
    );
    if (between) rutas[key] = { sale: skipSide, entra: skipSide, por: skipSide };
  }
  const nodos = Object.fromEntries([...at].map(([id, p]) => [id, toCell(p)]));
  const pattern = g.clusters.length
    ? "bloques"
    : sidecars.size
      ? "capas con carril"
      : [...at.values()].every((p) => p.across === 0)
        ? lr
          ? "fila"
          : "columna"
        : "árbol";
  return { sketch: { nodos, ...(Object.keys(rutas).length ? { rutas } : {}) }, pattern };
}
