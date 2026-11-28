import { describe, expect, it } from "vitest";
import { analyze } from "../src/render/mermaid-compose/analyze.js";
import { BENTO_PAD, planBento } from "../src/render/mermaid-compose/engines/bento.js";
import { FLYWHEEL_GAP, planFlywheel } from "../src/render/mermaid-compose/engines/flywheel.js";
import { planHub } from "../src/render/mermaid-compose/engines/hub.js";
import { planSerpentine } from "../src/render/mermaid-compose/engines/serpentine.js";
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

const chainGraph = (n: number, direction = "LR", leaves: Record<number, string> = {}) => {
  const ids = Array.from({ length: n }, (_, i) => `N${i}`);
  const g = graph(
    [...ids, ...Object.values(leaves)],
    [
      ...ids.slice(1).map((id, i) => `${ids[i]}>${id}`),
      ...Object.entries(leaves).map(([i, l]) => `N${i}>${l}:error`),
    ],
  );
  g.direction = direction;
  return g;
};
const planned = (p: LayoutPlan | { fallback: string }): LayoutPlan => {
  if ("fallback" in p) throw new Error(p.fallback);
  return p;
};

describe("planSerpentine", () => {
  it("folds a chain of 8 into rows read left to right, whatever its written direction", () => {
    for (const direction of ["LR", "RL", "TB", "BT"]) {
      const p = planned(planSerpentine(analyze(chainGraph(8, direction)), ROOM, 4.5));
      expect(p.engine).toMatch(/^serpentine \d×\d$/);
      for (let i = 1; i < 8; i++) {
        const [a, b] = [p.nodes[`N${i - 1}`]!, p.nodes[`N${i}`]!];
        if (a.y === b.y) expect(b.x, `${direction} N${i}`).toBeGreaterThan(a.x);
        else {
          // Carriage return: out to the right, down beside the row, left under it, down.
          expect(b.y).toBeGreaterThan(a.y);
          expect(b.x).toBeLessThan(a.x);
          const route = p.edges[`L_N${i - 1}_N${i}_${i - 1}`]!.points;
          expect(route).toHaveLength(5);
          expect(route[1]!.x).toBeGreaterThan(a.x + 60);
          expect(route[2]!.y).toBe(route[3]!.y);
          expect(route[3]!.x).toBe(b.x);
        }
      }
    }
  });

  it("puts a side leaf under its step, and the return below the leaf", () => {
    const p = planned(planSerpentine(analyze(chainGraph(9, "LR", { 2: "X" })), ROOM, 4.5));
    expect(p.nodes.X!.x).toBe(p.nodes.N2!.x);
    expect(p.nodes.X!.y).toBeGreaterThan(p.nodes.N2!.y + 40);
    const rowEnd = Object.entries(p.edges).find(
      ([, e]) => e.points.length === 5 && e.points[0]!.y === p.nodes.N2!.y,
    );
    if (rowEnd) expect(rowEnd[1].points[2]!.y).toBeGreaterThan(p.nodes.X!.y + 20);
  });

  it("does not take what is not a chain with leaves", () => {
    const g = chainGraph(8);
    g.nodes.push({ ...g.nodes[0]!, id: "Z", order: 99 });
    expect(planSerpentine(analyze(g), ROOM, 4.5)).toHaveProperty("fallback");
  });
});

describe("planHub", () => {
  const fan = graph(
    ["R", "A", "B", "C", "D", "E", "F"],
    ["R>A", "R>B", "R>C", "R>D", "R>E", "R>F"],
  );

  it("puts the hub between two wings of equal height, in source order", () => {
    const a = analyze(fan);
    expect(a.archetype).toBe("hub");
    const p = planned(planHub(a, ROOM, 4.5));
    expect(p.engine).toBe("hub 3+3");
    const hub = p.nodes.R!;
    for (const id of ["A", "B", "C"]) expect(p.nodes[id]!.x, id).toBeLessThan(hub.x);
    for (const id of ["D", "E", "F"]) expect(p.nodes[id]!.x, id).toBeGreaterThan(hub.x);
    expect(p.nodes.B!.y).toBeCloseTo(hub.y, 5);
    expect(p.nodes.A!.y).toBeLessThan(p.nodes.B!.y);
    // Through a channel on each side: hub → channel → branch.
    const route = p.edges["L_R_A_0"]!.points;
    expect(route).toHaveLength(4);
    expect(route[1]!.x).toBe(route[2]!.x);
    expect(route[1]!.x).toBeLessThan(hub.x - 60);
    expect(route[1]!.x).toBeGreaterThan(p.nodes.A!.x + 60);
  });

  it("puts what feeds the hub to the west and what it feeds to the east", () => {
    const g = graph(["R", "I1", "I2", "O1", "O2", "O3"], ["I1>R", "I2>R", "R>O1", "R>O2", "R>O3"]);
    const p = planned(planHub(analyze(g), ROOM, 4.5));
    for (const id of ["I1", "I2"]) expect(p.nodes[id]!.x, id).toBeLessThan(p.nodes.R!.x);
    for (const id of ["O1", "O2", "O3"]) expect(p.nodes[id]!.x, id).toBeGreaterThan(p.nodes.R!.x);
  });

  it("lays a two-step branch outwards from the hub", () => {
    const g = graph(["R", "A", "A2", "B", "C", "D"], ["R>A", "A>A2", "R>B", "R>C", "R>D"]);
    const p = planned(planHub(analyze(g), ROOM, 4.5));
    expect(Math.abs(p.nodes.A2!.x)).toBeGreaterThan(Math.abs(p.nodes.A!.x));
    expect(p.nodes.A2!.y).toBe(p.nodes.A!.y);
  });
});
