import { describe, expect, it } from "vitest";
import { analyze } from "../src/render/mermaid-compose/analyze.js";
import { BENTO_PAD, planBento } from "../src/render/mermaid-compose/engines/bento.js";
import {
  FLYWHEEL_GAP,
  FLYWHEEL_RATIOS,
  planFlywheel,
} from "../src/render/mermaid-compose/engines/flywheel.js";
import { planHub } from "../src/render/mermaid-compose/engines/hub.js";
import {
  LANE_GAP,
  TRACK_GAP,
  free,
  planLayered,
  shapeInset,
  toBorder,
} from "../src/render/mermaid-compose/engines/layered.js";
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

  it("makes the ring tall in a portrait column and wide in a landscape one", () => {
    const portrait = plan(LOOP);
    expect(portrait.height).toBeGreaterThan(portrait.width);
    const wide = planFlywheel(analyze(LOOP), { width: 1400, height: 600 }, 4.5);
    if ("fallback" in wide) throw new Error(wide.fallback);
    expect(wide.width).toBeGreaterThan(wide.height);
    // Taller than wide prints larger in the portrait column than the round ring did.
    const scale = (p: LayoutPlan, room: { width: number; height: number }) =>
      Math.min(1, room.width / p.width, room.height / p.height);
    FLYWHEEL_RATIOS.splice(0, FLYWHEEL_RATIOS.length, 1);
    try {
      const round = plan(LOOP);
      expect(scale(portrait, ROOM)).toBeGreaterThan(scale(round, ROOM));
    } finally {
      FLYWHEEL_RATIOS.splice(0, FLYWHEEL_RATIOS.length, 0.55, 0.65, 0.75, 0.85, 1, 1.2, 1.45);
    }
  });

  it("puts a cycle of four on the corners of a rectangle, with straight sides", () => {
    const g = graph(["A", "B", "C", "D"], ["A>B:guía", "B>C", "C>D:actualiza", "D>A"]);
    const p = plan(g);
    expect(p.engine).toBe("flywheel 4, rectangle");
    const at = (id: string) => p.nodes[id]!;
    // Clockwise from the top left: A B on top, D C below, columns aligned.
    expect(at("A").y).toBeCloseTo(at("B").y, 5);
    expect(at("D").y).toBeCloseTo(at("C").y, 5);
    expect(at("A").x).toBeCloseTo(at("D").x, 5);
    expect(at("B").x).toBeCloseTo(at("C").x, 5);
    expect(at("A").x).toBeLessThan(at("B").x);
    expect(at("A").y).toBeLessThan(at("D").y);
    for (const id of ["L_A_B_0", "L_B_C_1", "L_C_D_2", "L_D_A_3"]) {
      const e = p.edges[id]!;
      expect(e.points).toHaveLength(3);
      expect(e.curve).toBe("linear");
    }
    // Labels outside the rectangle: above the top side, below the bottom one.
    expect(p.edges["L_A_B_0"]!.label!.y).toBeLessThan(at("A").y);
    expect(p.edges["L_C_D_2"]!.label!.y).toBeGreaterThan(at("C").y);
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

  it("lays nested subgraphs out inside their parent, and edges to them on their border", () => {
    // S holds A and the subgraph T, which holds B and C; X, outside, points at T.
    const g = withClusters(["S/A", "T/B", "T/C", "X"], ["A>T", "B>C", "X>T"]);
    g.clusters.find((c) => c.id === "T")!.parentId = "S";
    const p = planBento(g, ROOM, 4.5);
    if ("fallback" in p) throw new Error(p.fallback);
    const [s, t] = [box(p, "S"), box(p, "T")];
    const inside = (o: typeof s, i: typeof s) =>
      i.x - i.width / 2 >= o.x - o.width / 2 - 0.5 &&
      i.x + i.width / 2 <= o.x + o.width / 2 + 0.5 &&
      i.y - i.height / 2 >= o.y - o.height / 2 - 0.5 &&
      i.y + i.height / 2 <= o.y + o.height / 2 + 0.5;
    expect(inside(s, t)).toBe(true);
    const nodeBox = (id: string) => {
      const n = g.nodes.find((x) => x.id === id)!;
      return { ...p.nodes[id]!, width: n.width, height: n.height };
    };
    for (const id of ["B", "C"]) expect(inside(t, nodeBox(id))).toBe(true);
    expect(inside(s, nodeBox("A"))).toBe(true);
    expect(inside(t, nodeBox("A"))).toBe(false);
    // Every edge has a route; the ones to T end on its border, not at its centre.
    for (const e of g.edges) expect(p.edges[e.id]?.points.length).toBeGreaterThanOrEqual(2);
    for (const e of g.edges.filter((x) => x.to === "T")) {
      const end = p.edges[e.id]!.points.at(-1)!;
      const onX = Math.abs(Math.abs(end.x - t.x) - t.width / 2) < 1;
      const onY = Math.abs(Math.abs(end.y - t.y) - t.height / 2) < 1;
      expect(p.edges[e.id]!.exact).toBe(true);
      expect(onX || onY).toBe(true);
    }
  });

  it("takes an edge round a subgraph it does not join, inside a subgraph", () => {
    // P holds X, Y and Z, one over another; the edge back from C to A goes round Y.
    const g = withClusters(["X/A", "Y/B", "Z/C"], ["A>B", "B>C", "C>A"]);
    g.clusters.push({ id: "P", title: "P", titleWidth: 80, titleHeight: 20, dir: "TB", order: 3 });
    for (const c of g.clusters) if (c.id !== "P") c.parentId = "P";
    const p = planBento(g, ROOM, 4.5);
    if ("fallback" in p) throw new Error(p.fallback);
    const y = box(p, "Y");
    const back = g.edges.find((e) => e.from === "C" && e.to === "A")!;
    const route = p.edges[back.id]!.points;
    const through = route.slice(1).some((q, i) => {
      const r = route[i]!;
      return (
        Math.max(r.x, q.x) > y.x - y.width / 2 &&
        Math.min(r.x, q.x) < y.x + y.width / 2 &&
        Math.max(r.y, q.y) > y.y - y.height / 2 &&
        Math.min(r.y, q.y) < y.y + y.height / 2
      );
    });
    expect(through).toBe(false);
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

  /** Room for three columns with their labels (708 wide), not four (884). */
  const WIDE = { width: 720, height: 949 };
  /** A plan folded in three rows, with labels between neighbours and on shared returns. */
  const PLAN = graph(
    ["P0", "P1", "P2", "T2", "P3", "U1", "P4", "P5", "P6", "U2"],
    [
      "P0>P1",
      "P1>P2",
      "P2>T2:no decide",
      "P2>P3:decide",
      "T2>P3",
      "P3>U1:menor",
      "P3>P4:doble",
      "U1>P4",
      "P4>P5:alcanza",
      "P5>P6",
      "P4>U2:no gana",
    ],
  );

  it("widens the gap between two steps of a row to hold their edge's label", () => {
    const p = planned(planSerpentine(analyze(PLAN), WIDE, 4.5));
    expect(p.engine).toBe("serpentine 3×3");
    for (const [from, to] of [
      ["P3", "U1"],
      ["P4", "P5"],
    ]) {
      const [a, b] = [p.nodes[from!]!, p.nodes[to!]!];
      expect(a.y).toBe(b.y);
      // The label (90) and a stretch of arrow on each side fit between the boxes (120 wide).
      expect(b.x - a.x - 120).toBeGreaterThanOrEqual(90 + 2 * 28);
    }
    // Columns stay aligned from row to row.
    expect(p.nodes.P0!.x).toBe(p.nodes.T2!.x);
    expect(p.nodes.P1!.x).toBe(p.nodes.P3!.x);
  });

  it("puts a label on a shared stretch at its own edge's end", () => {
    const p = planned(planSerpentine(analyze(PLAN), WIDE, 4.5));
    const label = (from: string, to: string) =>
      Object.entries(p.edges).find(([id]) => id.startsWith(`L_${from}_${to}_`))![1].label!;
    // The two returns of row 1 share their channel: each label over the drop into its step.
    expect(label("P2", "T2").x).toBeCloseTo(p.nodes.T2!.x);
    expect(label("P2", "P3").x).toBeCloseTo(p.nodes.P3!.x);
    expect(label("P2", "T2").y).toBeCloseTo(label("P2", "P3").y);
    // The edge that joins the return of row 2: its label under the step it leaves.
    expect(label("P3", "P4").x).toBeCloseTo(p.nodes.P3!.x);
    // A label between two steps of a row stays in the middle of its arrow.
    expect(label("P3", "U1").x).toBeCloseTo((p.nodes.P3!.x + p.nodes.U1!.x) / 2);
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

describe("planLayered", () => {
  const shaped = (g: MeasuredGraph, shapes: Record<string, [string, number, number]>) => {
    for (const n of g.nodes) {
      const s = shapes[n.id];
      if (s) [n.shape, n.width, n.height] = s;
    }
    return g;
  };
  const layered = async (g: MeasuredGraph, flip: "auto" | "never" = "never", room = ROOM) => {
    const p = await planLayered(analyze(g), room, 4.5, flip);
    if ("fallback" in p) throw new Error(p.fallback);
    return p;
  };
  const box = (g: MeasuredGraph, p: LayoutPlan, id: string) => {
    const n = g.nodes.find((x) => x.id === id)!;
    return { ...p.nodes[id]!, w: n.width, h: n.height };
  };

  it("lays the flow out in layers, every edge with a route and its labels on it", async () => {
    const g = graph(["A", "B", "C", "D"], ["A>B:sí", "A>C", "B>D", "C>D"]);
    const p = await layered(g);
    expect(p.engine).toBe("layered (ELK TB)");
    expect(p.nodes.B!.y).toBeGreaterThan(p.nodes.A!.y);
    expect(p.nodes.D!.y).toBeGreaterThan(p.nodes.B!.y);
    for (const e of Object.values(p.edges)) {
      expect(e.points.length).toBeGreaterThanOrEqual(3);
      expect(e.exact).toBe(true);
    }
    const ab = p.edges["L_A_B_0"]!;
    expect(ab.label).toBeDefined();
    // On the line: on one of the route's stretches.
    const on = ab.points.slice(1).some((q, i) => {
      const p0 = ab.points[i]!;
      const { x, y } = ab.label!;
      const inX = x >= Math.min(p0.x, q.x) - 1 && x <= Math.max(p0.x, q.x) + 1;
      const inY = y >= Math.min(p0.y, q.y) - 1 && y <= Math.max(p0.y, q.y) + 1;
      return inX && inY;
    });
    expect(on).toBe(true);
    const ids = g.nodes.map((n) => n.id);
    for (const [i, a] of ids.entries())
      for (const b of ids.slice(i + 1))
        expect(gap(box(g, p, a), box(g, p, b)), `${a} ${b}`).toBeGreaterThan(0);
  });

  it("centres a parent over its children", async () => {
    const g = graph(["R", "L", "M", "N"], ["R>L", "R>M", "R>N"]);
    const p = await layered(g);
    const xs = ["L", "M", "N"].map((id) => p.nodes[id]!.x);
    expect(Math.abs(p.nodes.R!.x - (Math.min(...xs) + Math.max(...xs)) / 2)).toBeLessThan(1);
  });

  it("sends a decision's negative exit out of its side, and ends arrows on the diamond", async () => {
    const g = shaped(graph(["A", "Q", "Y", "N"], ["A>Q", "Q>Y:Sí", "Q>N:No"]), {
      Q: ["diamond", 120, 120],
    });
    const p = await layered(g);
    const q = box(g, p, "Q");
    const onDiamond = (pt: { x: number; y: number }) =>
      Math.abs(Math.abs(pt.x - q.x) / (q.w / 2) + Math.abs(pt.y - q.y) / (q.h / 2) - 1);
    const yes = p.edges["L_Q_Y_1"]!.points;
    const no = p.edges["L_Q_N_2"]!.points;
    expect(yes[0]!.y).toBeGreaterThan(q.y); // south
    expect(no[0]!.x).toBeGreaterThan(q.x); // east
    expect(Math.abs(no[0]!.y - q.y)).toBeLessThan(1); // from the tip
    expect(onDiamond(yes[0]!)).toBeLessThan(0.01);
    expect(onDiamond(no[0]!)).toBeLessThan(0.01);
    expect(onDiamond(p.edges["L_A_Q_0"]!.points.at(-1)!)).toBeLessThan(0.01);
  });

  it("keeps the flow going down and sends a feedback edge up a channel on the left", async () => {
    const g = graph(["A", "B", "C", "D"], ["A>B", "B>C", "C>D", "D>B:otra vez"]);
    const a = analyze(g);
    expect(a.edgeKinds["L_D_B_3"]).toBe("feedback");
    const p = await layered(g);
    expect(p.nodes.B!.y).toBeLessThan(p.nodes.C!.y);
    expect(p.nodes.C!.y).toBeLessThan(p.nodes.D!.y);
    const back = p.edges["L_D_B_3"]!.points;
    // The other side from a decision's negative exits (east), so the two never merge.
    const left = (id: string) => p.nodes[id]!.x - 60;
    expect(back[0]!.x).toBeCloseTo(left("D"), 0); // leaves D by its side
    expect(back.at(-1)!.x).toBeCloseTo(left("B"), 0); // and comes back into B's
    expect(Math.abs(back[0]!.y - p.nodes.D!.y)).toBeLessThan(21);
    expect(Math.min(...back.map((pt) => pt.x))).toBeLessThan(left("C"));
  });

  it("gives every exit of a decision its own point, apart from the feedback edge", async () => {
    const g = shaped(
      graph(["A", "Q", "Y", "Z", "N", "F"], ["A>Q", "Q>Y:sí", "Q>Z:quizá", "Q>N:no", "Y>F", "F>Q"]),
      { Q: ["diamond", 120, 120] },
    );
    const p = await layered(g);
    const starts = ["L_Q_Y_1", "L_Q_Z_2", "L_Q_N_3"].map((id) => p.edges[id]!.points[0]!);
    const ends = p.edges["L_F_Q_5"]!.points.at(-1)!;
    const all = [...starts, ends];
    for (const [i, a] of all.entries())
      for (const b of all.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(5);
  });

  it("puts a sidecar in a lane on the right, each edge on its own track and entry", async () => {
    const g = graph(
      ["A", "B", "C", "D", "E", "DB"],
      ["A>B", "B>C", "C>D", "A>DB", "B>DB", "D>DB", "D>E"],
    );
    const a = analyze(g);
    expect(a.sidecars).toEqual(["DB"]);
    const p = await layered(g);
    const right = Math.max(...["A", "B", "C", "D", "E"].map((id) => p.nodes[id]!.x + 60));
    const db = p.nodes.DB!;
    expect(db.x - 60).toBeGreaterThanOrEqual(right + LANE_GAP - 1);
    expect(db.y).toBeGreaterThan(p.nodes.A!.y);
    expect(db.y).toBeLessThan(p.nodes.D!.y);
    const infra = ["L_A_DB_3", "L_B_DB_4", "L_D_DB_5"].map((id) => p.edges[id]!.points);
    for (const r of infra) {
      expect(r.at(-1)!.x).toBeCloseTo(db.x - 60, 5); // into the sidecar's side
      expect(Math.abs(r.at(-1)!.y - db.y)).toBeLessThanOrEqual(0.3 * 40 + 1e-9);
    }
    // Separate arrows (the author found merged ones harder to follow): distinct entries and
    // tracks, the tracks in the gap, TRACK_GAP apart.
    const entries = infra.map((r) => r.at(-1)!.y);
    expect(new Set(entries).size).toBe(3);
    const tracks = infra.map((r) => r.at(-2)!.x).sort((x, y) => x - y);
    expect(new Set(tracks).size).toBe(3);
    expect(tracks[1]! - tracks[0]!).toBeCloseTo(TRACK_GAP, 5);
    expect(tracks[0]).toBeGreaterThan(right);
    expect(tracks[2]).toBeLessThan(db.x - 60);
  });

  it("docks the sidecars under the drawing in LR", async () => {
    const g = graph(
      ["A", "B", "C", "D", "E", "LOG"],
      ["A>B", "B>C", "C>D", "A>LOG", "B>LOG", "D>LOG", "D>E"],
    );
    g.direction = "LR";
    const p = await layered(g);
    const bottom = Math.max(...["A", "B", "C", "D", "E"].map((id) => p.nodes[id]!.y + 20));
    expect(p.nodes.LOG!.y - 20).toBeGreaterThanOrEqual(bottom + LANE_GAP - 1);
    expect(p.edges["L_A_LOG_3"]!.points.at(-1)!.y).toBeCloseTo(p.nodes.LOG!.y - 20, 5);
  });

  it("turns the axis when the written one prints too small, unless told never to", async () => {
    const ids = Array.from({ length: 7 }, (_, i) => `N${i}`);
    const g = graph(
      ids,
      ids.slice(1).map((id, i) => `${ids[i]}>${id}`),
    );
    g.direction = "LR";
    const turned = await layered(g, "auto");
    expect(turned.engine).toBe("layered (ELK TB), turned from LR");
    expect((await layered(g, "never")).engine).toBe("layered (ELK LR)");
    // With room enough, the written axis stays.
    const wide = await layered(g, "auto", { width: 5000, height: 949 });
    expect(wide.engine).toBe("layered (ELK LR)");
  });

  it("leaves subgraphs to the bento engine", async () => {
    const g = graph(["A", "B"], ["A>B"]);
    g.clusters = [{ id: "S", title: "S", titleWidth: 10, titleHeight: 10, order: 9 }];
    expect(await planLayered(analyze(g), ROOM, 4.5)).toEqual({ fallback: "subgraphs (bento)" });
  });
});

describe("route ends on shapes", () => {
  const b = { x: 0, y: 0, w: 100, h: 60 };

  it("moves an end from the box to the border of round and pointed shapes", () => {
    // Top side, halfway to the corner: the diamond's border is half its height lower.
    expect(toBorder({ x: 25, y: -30 }, { x: 25, y: -80 }, b, { shape: "diamond" })).toEqual({
      x: 25,
      y: -15,
    });
    expect(toBorder({ x: 50, y: 15 }, { x: 90, y: 15 }, b, { shape: "diamond" })).toEqual({
      x: 25,
      y: 15,
    });
    expect(toBorder({ x: 0, y: 30 }, { x: 0, y: 80 }, b, { shape: "circle" })).toEqual({
      x: 0,
      y: 30,
    });
    expect(toBorder({ x: 25, y: 30 }, { x: 25, y: 80 }, b, { shape: "squareRect" })).toEqual({
      x: 25,
      y: 30,
    });
    // A slanted last stretch, or an end off the box, is left alone.
    expect(toBorder({ x: 25, y: -30 }, { x: 60, y: -80 }, b, { shape: "diamond" })).toEqual({
      x: 25,
      y: -30,
    });
  });

  it("knows how far inside its box each shape's border is", () => {
    expect(shapeInset("circle", 100, 100, 30, true)).toBeCloseTo(50 * (1 - Math.sqrt(1 - 0.36)));
    expect(shapeInset("stadium", 200, 40, 0, true)).toBe(0);
    expect(shapeInset("stadium", 200, 40, 95, true)).toBeCloseTo(20 - Math.sqrt(400 - 225));
    expect(shapeInset("stadium", 200, 40, 10, false)).toBeCloseTo(20 - Math.sqrt(300));
    expect(shapeInset("hexagon", 200, 40, 20, false)).toBeCloseTo(10);
    expect(shapeInset("hexagon", 200, 40, 95, true)).toBeCloseTo(10); // halfway down the slant
    expect(shapeInset("cylinder", 100, 80, 0, true)).toBe(0);
    expect(shapeInset("cylinder", 100, 80, 50, true)).toBeCloseTo(50 / 4.5);
    expect(shapeInset("cylinder", 100, 80, 20, false)).toBe(0);
    expect(shapeInset("squareRect", 100, 80, 40, true)).toBe(0);
  });

  it("finds the free point of a side", () => {
    expect(free(0, 40, [])).toBe(20);
    expect(free(0, 40, [20])).toBe(0);
    expect(free(0, 40, [20], 8)).toBe(8);
    expect(free(0, 40, [0, 10])).toBe(40);
  });
});
