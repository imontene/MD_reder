import { describe, expect, it } from "vitest";
import { analyze } from "../src/render/mermaid-compose/analyze.js";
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
