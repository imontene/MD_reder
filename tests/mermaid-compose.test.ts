import { describe, expect, it } from "vitest";
import { describeSmart } from "../src/convert.js";
import { parseDirectives } from "../src/render/mermaid-compose/directives.js";
import {
  planProvisional,
  SERPENTINE_MIN,
} from "../src/render/mermaid-compose/engines/provisional.js";
import { MAX_NODES, unsupported, wellFormed } from "../src/render/mermaid-compose/index.js";
import type { LayoutPlan, MeasuredGraph } from "../src/render/mermaid-compose/types.js";

const ROOM = { width: 642, height: 949 };

/** A measured graph of 100×40 nodes; `edges` as "A>B" or "A>B:label". */
function graph(direction: string, ids: string[], edges: string[]): MeasuredGraph {
  return {
    direction,
    nodes: ids.map((id, order) => ({
      id,
      label: id,
      shape: "squareRect",
      order,
      width: 100,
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
        labelWidth: label ? 40 : 0,
        labelHeight: label ? 20 : 0,
        pattern: "normal",
        type: "arrow_point",
        minlen: 1,
        order: ids.length + i,
      };
    }),
    clusters: [],
  };
}

const chain = (n: number, direction = "LR") => {
  const ids = Array.from({ length: n }, (_, i) => `N${i}`);
  return graph(
    direction,
    ids,
    ids.slice(1).map((id, i) => `${ids[i]}>${id}`),
  );
};

const plan = (g: MeasuredGraph): LayoutPlan => {
  const p = planProvisional(g, ROOM, 4.5);
  if ("fallback" in p) throw new Error(p.fallback);
  return p;
};

describe("parseDirectives", () => {
  it("reads the layout hints written as Mermaid comments, in any case", () => {
    const d = parseDirectives(
      "flowchart TD\n%% @Layout: Smart\n  %% @archetype: flywheel\n%% @sidecar: DB, LOG\n%% @spine: A -> B --> C\nA --> B",
    );
    expect(d).toEqual({
      layout: "smart",
      archetype: "flywheel",
      sidecars: ["DB", "LOG"],
      spine: ["A", "B", "C"],
      ignored: [],
    });
  });

  it("ignores ordinary comments and keeps unreadable hints for --verbose", () => {
    const d = parseDirectives(
      "flowchart TD\n%% a comment\n%% @layout: dagre\n%% @colour: red\nA --> B",
    );
    expect(d.layout).toBeUndefined();
    expect(d.ignored).toEqual(["%% @layout: dagre", "%% @colour: red"]);
  });
});

describe("unsupported", () => {
  it("accepts an ordinary flowchart", () => {
    expect(unsupported(chain(5))).toBeUndefined();
  });

  it("leaves to classic what the smart layout cannot place (§4.2)", () => {
    expect(unsupported(chain(MAX_NODES + 1))).toMatch(/more than/);
    expect(unsupported(graph("TD", ["A"], ["A>A"]))).toMatch(/itself/);
    expect(unsupported(graph("TD", ["A"], ["A>Z"]))).toMatch(/unknown/);
    const nested = graph("TD", ["A", "B"], ["A>S2"]);
    nested.clusters = [
      { id: "S1", title: "", titleWidth: 0, titleHeight: 0, order: 3 },
      { id: "S2", title: "", titleWidth: 0, titleHeight: 0, parentId: "S1", order: 4 },
    ];
    expect(unsupported(nested)).toMatch(/nested subgraph/);
    nested.edges = [];
    nested.clusters.push({
      id: "S3",
      title: "",
      titleWidth: 0,
      titleHeight: 0,
      parentId: "S2",
      order: 5,
    });
    expect(unsupported(nested)).toMatch(/two levels/);
  });
});

describe("wellFormed", () => {
  it("rejects data that does not have the expected shape", () => {
    expect(wellFormed(chain(3))).toBe(true);
    expect(wellFormed(undefined)).toBe(false);
    expect(wellFormed({ ...chain(3), nodes: [] })).toBe(false);
    const bad = chain(3);
    bad.nodes[0]!.width = Number.NaN;
    expect(wellFormed(bad)).toBe(false);
  });
});

describe("planProvisional", () => {
  it(`folds a chain of ${SERPENTINE_MIN} nodes into rows read left to right`, () => {
    for (const direction of ["LR", "RL", "TB"]) {
      const p = plan(chain(SERPENTINE_MIN, direction));
      expect(p.engine).toMatch(/^serpentine/);
      const at = (i: number) => p.nodes[`N${i}`]!;
      for (let i = 1; i < SERPENTINE_MIN; i++) {
        const [a, b] = [at(i - 1), at(i)];
        if (a.y === b.y) expect(b.x, `${direction} N${i}`).toBeGreaterThan(a.x);
        else {
          // Carriage return: down from the row's end, left through the gap, down into the next.
          expect(b.y).toBeGreaterThan(a.y);
          expect(b.x).toBeLessThan(a.x);
          const route = p.edges[`L_N${i - 1}_N${i}_${i - 1}`]!.points;
          expect(route).toHaveLength(4);
          expect(route[1]!.y).toBe(route[2]!.y);
          expect(route[1]!.y).toBeGreaterThan(a.y);
          expect(route[1]!.y).toBeLessThan(b.y);
        }
      }
    }
  });

  it(`leaves shorter chains and other graphs in layers`, () => {
    expect(plan(chain(SERPENTINE_MIN - 1)).engine).toMatch(/^layered/);
    const p = plan(graph("TD", ["A", "B", "C", "D"], ["A>B:sí", "A>C:no", "B>D", "C>D"]));
    expect(p.engine).toBe("layered 3 layers");
    expect(p.nodes.B!.y).toBe(p.nodes.C!.y);
    expect(p.nodes.D!.y).toBeGreaterThan(p.nodes.B!.y);
  });

  it("gives every edge at least three points and every label a position on its route", () => {
    const p = plan(graph("TD", ["A", "B", "C"], ["A>B:sí", "B>C", "C>A:otra vez"]));
    for (const e of Object.values(p.edges)) expect(e.points.length).toBeGreaterThanOrEqual(3);
    const labelled = p.edges["L_A_B_0"]!;
    expect(labelled.label).toBeDefined();
    expect(p.edges["L_B_C_1"]!.label).toBeUndefined();
    expect(p.labelShift).toBe(4.5);
  });

  it("routes a back edge around the outside of the drawing", () => {
    const p = plan(graph("TD", ["A", "B", "C"], ["A>B", "B>C", "C>A"]));
    const right = Math.max(...Object.values(p.nodes).map((n) => n.x + 50));
    const back = p.edges["L_C_A_2"]!.points;
    expect(back[1]!.x).toBeGreaterThan(right);
    expect(back[2]!.x).toBe(back[1]!.x);
  });

  it("leaves subgraphs to the bento engine of step 7.5", () => {
    const g = chain(3);
    g.clusters = [{ id: "S", title: "S", titleWidth: 10, titleHeight: 10, order: 9 }];
    expect(planProvisional(g, ROOM, 4.5)).toEqual({ fallback: "subgraphs (step 7.5)" });
  });
});

describe("describeSmart", () => {
  it("says which engine placed a diagram, or why classic was kept", () => {
    expect(
      describeSmart({
        used: true,
        engine: "serpentine 3×3",
        baseScale: 1,
        scale: 1,
        baseHeight: 656,
        height: 349,
      }),
    ).toBe("Mermaid smart layout: serpentine 3×3, scale 1.00 → 1.00, height 656 → 349 px");
    expect(describeSmart({ used: false, reason: "subgraphs (step 7.5)" })).toBe(
      "Mermaid smart layout: kept classic (subgraphs (step 7.5))",
    );
  });
});
