/**
 * The analyser of the smart layout (§4.4 of docs/ESPECIFICACION_MERMAID_LAYOUT.md): pure graph
 * work on the measured graph, in five steps.
 *
 * 1. Cycles: strongly connected components (Tarjan) and the edges that close them (`feedback`).
 * 2. Cross-cutting nodes (`sidecar`): a database, a log or a buffer many stages write to.
 * 3. Spine: the longest path from a source to a sink without sidecars and feedback edges.
 * 4. Decisions and their positive and negative exits; leaves only negative exits reach (`error`).
 * 5. Archetype: bento, flywheel, serpentine, hub or layered, unless a hint names one.
 *
 * Invisible edges are left out of the connectivity. Every threshold is a starting value, to be
 * calibrated with the corpus, kept as a named constant.
 */
import { ARCHETYPES, type Archetype, type Directives } from "./directives.js";
import type { MeasuredEdge, MeasuredGraph } from "./types.js";

/** A sidecar receives edges from at least this many nodes… */
export const SIDECAR_MIN_SOURCES = 3;
/** …placed at at least this many depths. */
export const SIDECAR_MIN_DEPTHS = 2;
/** Labels of cross-cutting infrastructure (compared without case or accents). */
export const SIDECAR_WORDS = [
  "db",
  "database",
  "postgres",
  "sql",
  "redis",
  "cache",
  "buffer",
  "log",
  "logs",
  "metricas",
  "metrics",
  "telemetria",
  "audit",
  "storage",
  "s3",
  "bus",
  "queue",
  "checkpoint",
  "checkpoints",
];
/** Shapes of stored data. */
const STORAGE_SHAPES = new Set(["cylinder", "cyl", "das", "lin-cyl", "h-cyl", "db", "database"]);
/** Shapes of a decision. */
const DECISION_SHAPES = new Set(["diamond", "question", "decision", "diam"]);
/** Labels of the exits of a decision no longer than this count as short. */
export const DECISION_LABEL_MAX = 18;
// The word must end there; `\b` would not do after an accented letter ("Sí").
export const POSITIVE =
  /^(s[ií]|yes|ok|true|v[aá]lido|éxito|pass|1|gana|promover)(?![\p{L}\p{N}])/iu;
export const NEGATIVE =
  /^(no|error|fail|fallo|false|inv[aá]lido|reject|timeout|0|descartar)(?![\p{L}\p{N}])/iu;

/** Bento: at least this many top-level subgraphs… */
export const BENTO_MIN_CLUSTERS = 2;
/** …holding at least this share of the nodes. */
export const BENTO_MIN_SHARE = 0.6;
/** Flywheel: one cycle of this many nodes… */
export const FLYWHEEL_MIN = 3;
export const FLYWHEEL_MAX = 8;
/** …with at least this share of the nodes (the rest enter or leave the ring)… */
export const FLYWHEEL_MIN_SHARE = 0.65;
/** …and at most this mean number of edges per node inside it. */
export const FLYWHEEL_MAX_DEGREE = 2.4;
/** Serpentine: a chain of at least this many nodes (author's decision, §5.4)… */
export const SERPENTINE_MIN_NODES = 8;
/** …whose spine holds at least this share of them. */
export const SERPENTINE_MIN_SPINE = 0.75;
/** Hub: at least this many nodes, and a node with this many neighbours at the least… */
export const HUB_MIN_NODES = 5;
export const HUB_MIN_DEGREE = 4;
/** …or this share of the other nodes, whichever is more… */
export const HUB_DEGREE_SHARE = 0.55;
/** …whose removal leaves at least this many components of at most HUB_BRANCH_MAX nodes. */
export const HUB_MIN_BRANCHES = 4;
export const HUB_BRANCH_MAX = 2;

export type NodeRole = "entry" | "spine" | "sink" | "decision" | "hub" | "sidecar" | "error";
export type EdgeKind = "primary" | "positive" | "negative" | "feedback" | "infra" | "normal";

export interface AnalyzedGraph {
  graph: MeasuredGraph;
  archetype: Archetype;
  /** Why this archetype, for --verbose. */
  reason: string;
  roles: Record<string, NodeRole[]>;
  /** One kind per edge, the first that applies: feedback, infra, negative, positive, primary. */
  edgeKinds: Record<string, EdgeKind>;
  /** Spine nodes, from entry to sink. */
  spine: string[];
  sidecars: string[];
  /** Longest-path depth of each node, without feedback edges. */
  depth: Record<string, number>;
  /** Flywheel: the ring, in the order of the cycle from its entry. */
  ring?: string[];
  /** Hub: the node at the centre. */
  hub?: string;
}

const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

export function analyze(g: MeasuredGraph, hints: Directives = { ignored: [] }): AnalyzedGraph {
  const ids = g.nodes.map((n) => n.id);
  const nodeIds = new Set(ids);
  const order = new Map(g.nodes.map((n) => [n.id, n.order]));
  const byOrder = (a: string, b: string) => order.get(a)! - order.get(b)!;
  // Node-to-node edges that carry meaning; edges to subgraphs are left to the bento engine.
  const edges = g.edges.filter(
    (e) => e.pattern !== "invisible" && nodeIds.has(e.from) && nodeIds.has(e.to) && e.from !== e.to,
  );
  const out = (id: string, among = edges) => among.filter((e) => e.from === id);
  const into = (id: string, among = edges) => among.filter((e) => e.to === id);

  // 1. Cycles
  const components = stronglyConnected(ids, edges);
  const feedback = feedbackEdges(ids, edges, byOrder);
  const dag = edges.filter((e) => !feedback.has(e));
  const depth = longestDepth(ids, dag);

  // 2. Sidecars
  const hinted = (hints.sidecars ?? []).filter((id) => nodeIds.has(id));
  const sidecars = hints.sidecars
    ? hinted
    : ids.filter((id) => {
        const from = into(id, dag).map((e) => e.from);
        if (new Set(from).size < SIDECAR_MIN_SOURCES) return false;
        if (new Set(from.map((f) => depth[f])).size < SIDECAR_MIN_DEPTHS) return false;
        const node = g.nodes.find((n) => n.id === id)!;
        const feeds = out(id, dag);
        const sinkLike =
          feeds.length === 0 ||
          (feeds.length === 1 &&
            out(feeds[0]!.to, dag).length === 0 &&
            into(feeds[0]!.to, dag).length === 1);
        const words = normalize(node.label).split(/[^a-z0-9]+/);
        const infra =
          sinkLike ||
          STORAGE_SHAPES.has(node.shape) ||
          SIDECAR_WORDS.some((w) => words.includes(w) || normalize(node.id) === w);
        return infra && !disconnects(id, ids, dag);
      });
  const sidecarSet = new Set(sidecars);

  // 3. Spine
  const core = dag.filter((e) => !sidecarSet.has(e.from) && !sidecarSet.has(e.to));
  const coreIds = ids.filter((id) => !sidecarSet.has(id));
  const hintedSpine = (hints.spine ?? []).filter((id) => nodeIds.has(id));
  const spine = hintedSpine.length >= 2 ? hintedSpine : longestPath(coreIds, core, byOrder);

  // 4. Decisions
  const decisions = ids.filter((id) => {
    const node = g.nodes.find((n) => n.id === id)!;
    const exits = out(id);
    return (
      DECISION_SHAPES.has(node.shape) ||
      /\?\s*$/.test(node.label) ||
      (exits.length >= 2 && exits.every((e) => e.label && e.label.length <= DECISION_LABEL_MAX))
    );
  });
  const polarity = (e: MeasuredEdge): "positive" | "negative" | undefined =>
    !decisions.includes(e.from) || !e.label
      ? undefined
      : NEGATIVE.test(e.label.trim())
        ? "negative"
        : POSITIVE.test(e.label.trim())
          ? "positive"
          : undefined;
  const errors = ids.filter((id) => {
    const incoming = into(id);
    return (
      out(id).length === 0 &&
      incoming.length > 0 &&
      incoming.every((e) => polarity(e) === "negative" || e.pattern === "dotted")
    );
  });

  // Roles and edge kinds
  const roles: Record<string, NodeRole[]> = Object.fromEntries(ids.map((id) => [id, []]));
  const add = (id: string, role: NodeRole) => roles[id]!.includes(role) || roles[id]!.push(role);
  spine.forEach((id, i) => add(id, i === 0 ? "entry" : i === spine.length - 1 ? "sink" : "spine"));
  for (const id of sidecars) add(id, "sidecar");
  for (const id of decisions) add(id, "decision");
  for (const id of errors) add(id, "error");
  const onSpine = new Set(spine.slice(1).map((id, i) => `${spine[i]}>${id}`));
  const edgeKinds: Record<string, EdgeKind> = {};
  for (const e of g.edges) {
    edgeKinds[e.id] = feedback.has(e)
      ? "feedback"
      : sidecarSet.has(e.to)
        ? "infra"
        : (polarity(e) ?? (onSpine.has(`${e.from}>${e.to}`) ? "primary" : "normal"));
  }

  // 5. Archetype
  const result = (archetype: Archetype, reason: string, extra: Partial<AnalyzedGraph> = {}) => {
    if (extra.hub) add(extra.hub, "hub");
    return { graph: g, archetype, reason, roles, edgeKinds, spine, sidecars, depth, ...extra };
  };
  const n = coreIds.length;
  const top = g.clusters.filter((c) => !c.parentId);
  const inTop = g.nodes.filter((node) => {
    let p = node.parentId;
    while (p && g.clusters.find((c) => c.id === p)?.parentId)
      p = g.clusters.find((c) => c.id === p)!.parentId;
    return p !== undefined && top.some((c) => c.id === p);
  }).length;
  const cyclic = components.filter((c) => c.length > 1).sort((a, b) => b.length - a.length);
  const ring = cyclic.length === 1 ? ringOf(cyclic[0]!, edges, byOrder) : undefined;
  const hub = findHub(coreIds, core);

  if (hints.archetype && (ARCHETYPES as readonly string[]).includes(hints.archetype)) {
    return result(hints.archetype, "%% @archetype", {
      ...(hints.archetype === "flywheel" && cyclic[0]
        ? { ring: ringOf(cyclic[0], edges, byOrder) }
        : {}),
      ...(hints.archetype === "hub" && hub ? { hub } : {}),
    });
  }
  if (top.length >= BENTO_MIN_CLUSTERS && inTop >= BENTO_MIN_SHARE * g.nodes.length)
    return result("bento", `${top.length} subgraphs hold ${inTop} of ${g.nodes.length} nodes`);
  if (top.length === 0) {
    if (
      ring &&
      ring.length >= FLYWHEEL_MIN &&
      ring.length <= FLYWHEEL_MAX &&
      ring.length >= FLYWHEEL_MIN_SHARE * n
    ) {
      const inside = new Set(ring);
      const internal = edges.filter((e) => inside.has(e.from) && inside.has(e.to)).length;
      // A decision on the ring with a way out of it makes a loop that is left (a "while"):
      // the author draws it as a row or column with the way back alongside, not as a ring.
      const exitLoop = ring.some(
        (id) => decisions.includes(id) && out(id).some((e) => !inside.has(e.to)),
      );
      if (internal / ring.length <= FLYWHEEL_MAX_DEGREE / 2 && !exitLoop)
        return result("flywheel", `a cycle of ${ring.length} of ${n} nodes`, { ring });
    }
    const longestCycle = cyclic[0]?.length ?? 0;
    const sideLeaves = spine.every((id) => {
      const off = out(id, core).filter((e) => !spine.includes(e.to));
      return off.length <= 1 && off.every((e) => out(e.to, core).length === 0);
    });
    if (
      n >= SERPENTINE_MIN_NODES &&
      spine.length >= SERPENTINE_MIN_SPINE * n &&
      sideLeaves &&
      longestCycle <= 2
    )
      return result("serpentine", `a chain of ${spine.length} of ${n} nodes`);
    if (hub) return result("hub", `${hub} reaches most of the other nodes`, { hub });
  }
  return result("layered", top.length ? "subgraphs" : "general graph");
}

/** Strongly connected components (Tarjan). */
export function stronglyConnected(ids: string[], edges: MeasuredEdge[]): string[][] {
  let index = 0;
  const idx = new Map<string, number>();
  const low = new Map<string, number>();
  const stack: string[] = [];
  const on = new Set<string>();
  const out: string[][] = [];
  const visit = (v: string) => {
    idx.set(v, index);
    low.set(v, index++);
    stack.push(v);
    on.add(v);
    for (const e of edges.filter((e) => e.from === v)) {
      if (!idx.has(e.to)) {
        visit(e.to);
        low.set(v, Math.min(low.get(v)!, low.get(e.to)!));
      } else if (on.has(e.to)) low.set(v, Math.min(low.get(v)!, idx.get(e.to)!));
    }
    if (low.get(v) === idx.get(v)) {
      const comp: string[] = [];
      let w: string;
      do {
        w = stack.pop()!;
        on.delete(w);
        comp.push(w);
      } while (w !== v);
      out.push(comp);
    }
  };
  for (const id of ids) if (!idx.has(id)) visit(id);
  return out;
}

/** Edges that close a cycle: depth-first search from the entries, in source order. */
function feedbackEdges(
  ids: string[],
  edges: MeasuredEdge[],
  byOrder: (a: string, b: string) => number,
): Set<MeasuredEdge> {
  const back = new Set<MeasuredEdge>();
  const state = new Map<string, 1 | 2>();
  const visit = (id: string) => {
    state.set(id, 1);
    for (const e of edges.filter((e) => e.from === id).sort((a, b) => a.order - b.order)) {
      const s = state.get(e.to);
      if (s === 1) back.add(e);
      else if (!s) visit(e.to);
    }
    state.set(id, 2);
  };
  const targets = new Set(edges.map((e) => e.to));
  for (const id of ids.filter((id) => !targets.has(id)).sort(byOrder))
    if (!state.get(id)) visit(id);
  for (const id of [...ids].sort(byOrder)) if (!state.get(id)) visit(id);
  return back;
}

/** Longest-path depth of each node in an acyclic graph (sources at 0). */
function longestDepth(ids: string[], dag: MeasuredEdge[]): Record<string, number> {
  const depth: Record<string, number> = Object.fromEntries(ids.map((id) => [id, 0]));
  for (let i = 0; i < ids.length; i++)
    for (const e of dag) depth[e.to] = Math.max(depth[e.to]!, depth[e.from]! + 1);
  return depth;
}

/** Longest directed path from a source to a sink; ties go to positive exits, then source order. */
function longestPath(
  ids: string[],
  dag: MeasuredEdge[],
  byOrder: (a: string, b: string) => number,
): string[] {
  if (!ids.length) return [];
  const memo = new Map<string, string[]>();
  const negative = (e: MeasuredEdge) => !!e.label && NEGATIVE.test(e.label.trim());
  const from = (id: string): string[] => {
    const known = memo.get(id);
    if (known) return known;
    let best: string[] = [id];
    let bestNegative = true;
    for (const e of dag.filter((e) => e.from === id).sort((a, b) => byOrder(a.to, b.to))) {
      const rest = [id, ...from(e.to)];
      const neg = negative(e);
      if (rest.length > best.length || (rest.length === best.length && bestNegative && !neg)) {
        best = rest;
        bestNegative = neg;
      }
    }
    memo.set(id, best);
    return best;
  };
  const targets = new Set(dag.map((e) => e.to));
  const sources = ids.filter((id) => !targets.has(id)).sort(byOrder);
  let best: string[] = [];
  for (const s of sources.length ? sources : [[...ids].sort(byOrder)[0]!]) {
    const path = from(s);
    if (path.length > best.length) best = path;
  }
  return best;
}

/** True when removing `id` leaves some source unable to reach the main sinks. */
function disconnects(id: string, ids: string[], dag: MeasuredEdge[]): boolean {
  const rest = dag.filter((e) => e.from !== id && e.to !== id);
  const fedOnlyBy = (t: string) => dag.filter((e) => e.to === t).every((e) => e.from === id);
  const targets = new Set(dag.map((e) => e.to));
  const sources = ids.filter((s) => s !== id && !targets.has(s));
  const sinks = new Set(
    ids.filter(
      (t) => t !== id && !dag.some((e) => e.from === t) && !(targets.has(t) && fedOnlyBy(t)),
    ),
  );
  // Without it there would be no main sink left: it is the diagram's outcome, not a sidecar.
  if (!sinks.size) return true;
  return sources.some((s) => {
    const seen = new Set([s]);
    const queue = [s];
    while (queue.length) {
      const v = queue.shift()!;
      if (sinks.has(v)) return false;
      for (const e of rest.filter((e) => e.from === v))
        if (!seen.has(e.to)) {
          seen.add(e.to);
          queue.push(e.to);
        }
    }
    return true;
  });
}

/** The cycle through a component, in edge order from its entry; undefined if it is not one ring. */
function ringOf(
  component: string[],
  edges: MeasuredEdge[],
  byOrder: (a: string, b: string) => number,
): string[] | undefined {
  const inside = new Set(component);
  const internal = edges.filter((e) => inside.has(e.from) && inside.has(e.to));
  const entered = component.filter((id) => edges.some((e) => e.to === id && !inside.has(e.from)));
  const start = (entered.length ? entered : component).sort(byOrder)[0]!;
  const ring = [start];
  for (;;) {
    const next = internal
      .filter((e) => e.from === ring.at(-1) && !ring.includes(e.to))
      .sort((a, b) => a.order - b.order)[0];
    if (!next) break;
    ring.push(next.to);
  }
  const closes = internal.some((e) => e.from === ring.at(-1) && e.to === start);
  return ring.length === component.length && closes ? ring : undefined;
}

/** A node most others hang from in short branches (§4.4, hub rule), or undefined. */
function findHub(ids: string[], edges: MeasuredEdge[]): string | undefined {
  const n = ids.length;
  if (n < HUB_MIN_NODES) return undefined;
  const need = Math.max(HUB_MIN_DEGREE, Math.ceil(HUB_DEGREE_SHARE * (n - 1)));
  const neighbours = (id: string, among: MeasuredEdge[]) =>
    new Set(among.flatMap((e) => (e.from === id ? [e.to] : e.to === id ? [e.from] : [])));
  let best: { id: string; degree: number } | undefined;
  for (const id of ids) {
    const degree = neighbours(id, edges).size;
    if (degree < need || (best && degree <= best.degree)) continue;
    const rest = edges.filter((e) => e.from !== id && e.to !== id);
    const seen = new Set<string>([id]);
    let small = 0;
    for (const start of ids) {
      if (seen.has(start)) continue;
      const comp = [start];
      seen.add(start);
      for (let k = 0; k < comp.length; k++)
        for (const m of neighbours(comp[k]!, rest))
          if (!seen.has(m)) {
            seen.add(m);
            comp.push(m);
          }
      if (comp.length <= HUB_BRANCH_MAX) small++;
    }
    if (small >= HUB_MIN_BRANCHES) best = { id, degree };
  }
  return best?.id;
}
