import { describe, expect, it } from "vitest";
import { analyze } from "../src/render/mermaid-compose/analyze.js";
import { BENTO_PAD, planBento } from "../src/render/mermaid-compose/engines/bento.js";
import { FLYWHEEL_GAP, planFlywheel } from "../src/render/mermaid-compose/engines/flywheel.js";
import type { LayoutPlan, MeasuredGraph } from "../src/render/mermaid-compose/types.js";

const ROOM = { width: 642, height: 949 };

/** Nodes "A" (120×40) and edges "A>B" or "A>B:label" (label 90×20). */
function graph(nodes: string[], edges: string[]): MeasuredGraph {
  return {
    direction: "TD",
    nodes: nodes.map((id, order) => ({
      id,
      label: id,
      shape: "squareRect",
      order,
      width: 120,
      height: 40,
    })),
    edges: edges.map((spec, i) => {
      const [ends, label = ""] = spec.split(":");
      const [from, to] = ends!.split(">");
      return {
        id: `L_${from}_${to}_${i}`,
        from: from!,
        to: to!,
        label,
        labelWidth: label ? 90 : 0,
        labelHeight: label ? 20 : 0,
        pattern: "normal",
        type: "arrow_point",
        minlen: 1,
        order: nodes.length + i,
      };
    }),
    clusters: [],
  };
}

/** The training loop of the author's real case R3, with its labels. */
const LOOP = graph(
  ["S", "P", "M", "R", "B", "T", "A", "N"],
  [
    "S>P:archivo",
    "P>M:menos sim.",
    "M>P",
    "M>R:fin",
    "R>B:peso",
    "B>T:sorpresa",
    "A>T:equilibrio",
    "T>N",
    "N>P",
  ],
);

const plan = (g: MeasuredGraph): LayoutPlan => {
  const p = planFlywheel(analyze(g), ROOM, 4.5);
  if ("fallback" in p) throw new Error(p.fallback);
  return p;
};
const gap = (a: { x: number; y: number; w: number; h: number }, b: typeof a) =>
  Math.max(Math.abs(a.x - b.x) - (a.w + b.w) / 2, Math.abs(a.y - b.y) - (a.h + b.h) / 2);

describe("planFlywheel", () => {
  const p = plan(LOOP);
  const ring = ["P", "M", "R", "B", "T", "N"];
  const at = (id: string) => p.nodes[id]!;

  it("puts the ring clockwise from 12 o'clock, in the order of the cycle", () => {
    expect(p.engine).toBe("flywheel 6");
    const top = at("P");
    for (const id of ring.slice(1)) expect(at(id).y, id).toBeGreaterThan(top.y);
    expect(Math.abs(top.x)).toBeLessThan(1);
    expect(at("M").x).toBeGreaterThan(top.x); // clockwise: the next node is to the right
    expect(at("N").x).toBeLessThan(top.x); // and the last one comes back on the left
  });

  it("keeps every node and label apart", () => {
    const boxes = [
      ...LOOP.nodes.map((n) => ({ ...at(n.id), w: n.width, h: n.height, id: n.id })),
      ...LOOP.edges
        .filter((e) => e.label)
        .map((e) => ({ ...p.edges[e.id]!.label!, w: e.labelWidth, h: e.labelHeight, id: e.id })),
    ];
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++)
        expect(
          gap(boxes[i]!, boxes[j]!),
          `${boxes[i]!.id} / ${boxes[j]!.id}`,
        ).toBeGreaterThanOrEqual(FLYWHEEL_GAP - 1);
  });

  it("draws the cycle as arcs with labels outside, and the way back inside", () => {
    const along = p.edges["L_P_M_1"]!;
    expect(along.points.length).toBeGreaterThan(3);
    expect(along.curve).toBe("catmullRom");
    const mid = along.points[Math.floor(along.points.length / 2)]!;
    expect(Math.hypot(along.label!.x, along.label!.y)).toBeGreaterThan(Math.hypot(mid.x, mid.y));
    const back = p.edges["L_M_P_2"]!.points;
    expect(back).toHaveLength(3);
    const chord = { x: (at("M").x + at("P").x) / 2, y: (at("M").y + at("P").y) / 2 };
    expect(Math.hypot(back[1]!.x, back[1]!.y)).toBeLessThan(Math.hypot(chord.x, chord.y));
  });

  it("places nodes off the ring outwards from the node they feed", () => {
    for (const [outer, anchor] of [
      ["S", "P"],
      ["A", "T"],
    ] as const)
      expect(Math.hypot(at(outer).x, at(outer).y), outer).toBeGreaterThan(
        Math.hypot(at(anchor).x, at(anchor).y),
      );
    for (const e of Object.values(p.edges)) expect(e.points.length).toBeGreaterThanOrEqual(3);
  });

  it("needs a ring", () => {
    const chain = graph(["A", "B", "C"], ["A>B", "B>C"]);
    expect(planFlywheel(analyze(chain), ROOM, 4.5)).toEqual({ fallback: "no ring to draw" });
  });
});

/** A graph whose nodes "S1/A" live in subgraph S1 (titles 80×20, listed last to first as Mermaid does). */
function withClusters(nodes: string[], edges: string[], direction = "TD"): MeasuredGraph {
  const ids = nodes.map((n) => n.split("/").at(-1)!);
  const g = graph(ids, edges);
  g.direction = direction;
  const clusters = [...new Set(nodes.filter((n) => n.includes("/")).map((n) => n.split("/")[0]!))];
  g.clusters = clusters.reverse().map((id, order) => ({
    id,
    title: id,
    titleWidth: 80,
    titleHeight: 20,
    dir: "LR",
    order,
  }));
  nodes.forEach((n, i) => {
    if (n.includes("/")) g.nodes[i]!.parentId = n.split("/")[0];
  });
  g.nodes.forEach((n) => (n.order += clusters.length));
  return g;
}

describe("planBento", () => {
  const box = (p: LayoutPlan, id: string) => p.clusters[id]!;

  it("stacks connected subgraphs along the flow, all as wide as the widest", () => {
    const g = withClusters(
      ["In/A", "In/B", "In/C", "In/D", "Out/E", "Out/F"],
      ["A>B", "B>C", "C>D", "E>F", "In>Out"],
    );
    const p = planBento(g, ROOM, 4.5);
    if ("fallback" in p) throw new Error(p.fallback);
    expect(p.engine).toBe("bento 2×1");
    expect(box(p, "Out").y).toBeGreaterThan(box(p, "In").y);
    expect(box(p, "Out").width).toBe(box(p, "In").width);
    const link = p.edges["L_In_Out_4"]!.points;
    expect(link.length).toBeGreaterThanOrEqual(3);
  });

  it("keeps each subgraph's nodes inside it, under the title band", () => {
    const g = withClusters(["S/A", "S/B", "T/C"], ["A>B", "S>T"]);
    const p = planBento(g, ROOM, 4.5);
    if ("fallback" in p) throw new Error(p.fallback);
    for (const [id, cluster] of [
      ["A", "S"],
      ["B", "S"],
      ["C", "T"],
    ] as const) {
      const n = p.nodes[id]!;
      const c = box(p, cluster);
      expect(n.x - 60, id).toBeGreaterThanOrEqual(c.x - c.width / 2 + BENTO_PAD - 1);
      expect(n.x + 60, id).toBeLessThanOrEqual(c.x + c.width / 2 - BENTO_PAD + 1);
      expect(n.y - 20, id).toBeGreaterThanOrEqual(c.y - c.height / 2 + 20 + BENTO_PAD - 1);
      expect(n.y + 20, id).toBeLessThanOrEqual(c.y + c.height / 2 + 1);
    }
    // Inside S (direction LR), A comes before B.
    expect(p.nodes.B!.x).toBeGreaterThan(p.nodes.A!.x);
  });

  it("spreads unconnected subgraphs over a grid, in source order", () => {
    // Three wide subgraphs: one per row prints larger than side by side.
    const nodes = ["S1", "S2", "S3"].flatMap((s, i) => [`${s}/A${i}`, `${s}/B${i}`, `${s}/C${i}`]);
    const g = withClusters(nodes, ["A0>B0", "B0>C0", "A1>B1", "B1>C1", "A2>B2", "B2>C2"]);
    const p = planBento(g, ROOM, 4.5);
    if ("fallback" in p) throw new Error(p.fallback);
    expect(p.engine).toBe("bento 3×1");
    expect(box(p, "S2").y).toBeGreaterThan(box(p, "S1").y);
    expect(box(p, "S3").y).toBeGreaterThan(box(p, "S2").y);
    // Small ones share rows instead.
    const small = withClusters(["P/A", "Q/B", "R/C", "T/D"], []);
    const q = planBento(small, ROOM, 4.5);
    if ("fallback" in q) throw new Error(q.fallback);
    expect(q.engine).not.toBe("bento 4×1");
    expect(box(q, "P").height).toBe(box(q, "Q").height);
  });

  it("leaves nested subgraphs to classic for now", () => {
    const g = withClusters(["S/A", "T/B"], []);
    g.clusters[0]!.parentId = "S";
    expect(planBento(g, ROOM, 4.5)).toEqual({ fallback: "nested subgraphs (later)" });
  });
});
