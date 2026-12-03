import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Page } from "puppeteer-core";
import { BrowserPool } from "../src/convert.js";
import { renderMarkdown } from "../src/markdown/index.js";
import {
  analyze,
  NEGATIVE,
  POSITIVE,
  stronglyConnected,
} from "../src/render/mermaid-compose/analyze.js";
import { parseDirectives } from "../src/render/mermaid-compose/directives.js";
import { measure, type MeasuredGraph } from "../src/render/mermaid-compose/index.js";
import { mermaidConfig, openMermaidPage } from "../src/render/mermaid.js";
import { browserRequired, fixture, testBrowser } from "./helpers.js";

/**
 * A measured graph from a small notation: nodes as "A" or "A:shape:label", edges as "A>B",
 * "A>B:label" or "A.>B" (dotted).
 */
function graph(nodes: string[], edges: string[], direction = "TD"): MeasuredGraph {
  return {
    direction,
    nodes: nodes.map((spec, order) => {
      const [id, shape = "squareRect", label = id] = spec.split(":");
      return { id: id!, shape, label: label!, order, width: 100, height: 40 };
    }),
    edges: edges.map((spec, i) => {
      const [ends, label = ""] = spec.split(":");
      const dotted = ends!.includes(".>");
      const [from, to] = ends!.split(dotted ? ".>" : ">");
      return {
        id: `L_${from}_${to}_${i}`,
        from: from!,
        to: to!,
        label,
        labelWidth: 0,
        labelHeight: 0,
        pattern: dotted ? "dotted" : "normal",
        type: "arrow_point",
        minlen: 1,
        order: nodes.length + i,
      };
    }),
    clusters: [],
  };
}
const ids = (n: number, p = "N") => Array.from({ length: n }, (_, i) => `${p}${i}`);
const chainEdges = (list: string[]) => list.slice(1).map((id, i) => `${list[i]}>${id}`);

describe("polarity of decision exits", () => {
  it("reads positive and negative words, accented ones included", () => {
    for (const w of ["Sí", "si", "yes", "OK", "válido", "pass"])
      expect(POSITIVE.test(w), w).toBe(true);
    for (const w of ["No", "error", "Fallo", "inválido", "timeout"])
      expect(NEGATIVE.test(w), w).toBe(true);
    for (const w of ["sigue", "nodo", "okapi", "noche"]) {
      expect(POSITIVE.test(w), w).toBe(false);
      expect(NEGATIVE.test(w), w).toBe(false);
    }
  });
});

describe("analyze", () => {
  it("finds cycles and marks the edges that close them as feedback", () => {
    const g = graph(["A", "B", "C", "D"], ["A>B", "B>C", "C>B", "C>D"]);
    expect(stronglyConnected(["A", "B", "C", "D"], g.edges).map((c) => c.sort())).toContainEqual([
      "B",
      "C",
    ]);
    expect(analyze(g).edgeKinds["L_C_B_2"]).toBe("feedback");
  });

  it("takes the longest path as the spine, preferring positive exits on a tie", () => {
    const g = graph(["A", "Q:diamond:¿Listo?", "Y", "N"], ["A>Q", "Q>N:no", "Q>Y:sí"]);
    const a = analyze(g);
    expect(a.spine).toEqual(["A", "Q", "Y"]);
    expect(a.roles.A).toEqual(["entry"]);
    expect(a.roles.Q).toEqual(["spine", "decision"]);
    expect(a.edgeKinds["L_Q_Y_2"]).toBe("positive");
    expect(a.edgeKinds["L_Q_N_1"]).toBe("negative");
    expect(a.roles.N).toContain("error");
  });

  it("marks leaves reached only by dotted edges as errors", () => {
    const a = analyze(graph(["A", "B", "X"], ["A>B", "A.>X:desactivación"]));
    expect(a.roles.X).toContain("error");
  });

  it("finds a database many stages write to, and routes those edges as infra", () => {
    // The payments example of the ideation: the flow goes on past the database.
    const g = graph(
      ["U", "G", "A", "V", "P", "L", "N", "DB:cylinder:PostgreSQL"],
      ["U>G", "G>A", "A>V", "V>P", "P>L", "L>N", "A>DB", "V>DB", "P>DB", "L>DB"],
    );
    const a = analyze(g);
    expect(a.sidecars).toEqual(["DB"]);
    expect(a.edgeKinds["L_A_DB_6"]).toBe("infra");
    expect(a.spine).toEqual(["U", "G", "A", "V", "P", "L", "N"]);
  });

  it("never takes the diagram's only outcome, nor a node it cannot do without, as a sidecar", () => {
    // Residual block: the sum is fed from three depths but it is where everything ends.
    const g = graph(
      ["X", "C1", "C2", "SUM:squareRect:suma con la entrada"],
      ["X>C1", "C1>C2", "C2>SUM", "X>SUM", "C1>SUM"],
    );
    expect(analyze(g).sidecars).toEqual([]);
  });

  it("follows the hints written in the diagram", () => {
    const g = graph(ids(4), chainEdges(ids(4)));
    const hints = parseDirectives("%% @archetype: hub\n%% @sidecar: N3\n%% @spine: N0 -> N1");
    const a = analyze(g, hints);
    expect(a.archetype).toBe("hub");
    expect(a.reason).toBe("%% @archetype");
    expect(a.sidecars).toEqual(["N3"]);
    expect(a.spine).toEqual(["N0", "N1"]);
  });

  describe("archetype", () => {
    it("serpentine: a chain of 8 or more nodes, not shorter", () => {
      expect(analyze(graph(ids(8), chainEdges(ids(8)))).archetype).toBe("serpentine");
      expect(analyze(graph(ids(7), chainEdges(ids(7)))).archetype).toBe("layered");
    });

    it("serpentine allows one leaf beside a step, not a branch", () => {
      const list = ids(8);
      expect(analyze(graph([...list, "X"], [...chainEdges(list), "N3>X"])).archetype).toBe(
        "serpentine",
      );
      expect(
        analyze(graph([...list, "X", "Y"], [...chainEdges(list), "N3>X", "X>Y"])).archetype,
      ).toBe("layered");
    });

    it("flywheel: one cycle holding most of the nodes, in the order of the cycle", () => {
      const a = analyze(
        graph(["S", "A", "B", "C", "D", "E"], ["S>A", "A>B", "B>C", "C>D", "D>E", "E>A"]),
      );
      expect(a.archetype).toBe("flywheel");
      expect(a.ring).toEqual(["A", "B", "C", "D", "E"]);
    });

    it("not flywheel: a loop that a decision leaves (a while), drawn as a row or column", () => {
      // A > B > C > D?, yes back to A, no on to E: the author draws a row with the way back.
      const a = analyze(
        graph(
          ["A", "B", "C", "D:diamond:¿Quedan?", "E"],
          ["A>B", "B>C", "C>D", "D>A:sí", "D>E:no"],
          "LR",
        ),
      );
      expect(a.archetype).toBe("layered");
      expect(a.ring).toBeUndefined();
    });

    it("hub: a node most others hang from in short branches", () => {
      const a = analyze(graph(["R", "A", "B", "C", "D", "E"], ["R>A", "R>B", "R>C", "R>D", "R>E"]));
      expect(a.archetype).toBe("hub");
      expect(a.hub).toBe("R");
      expect(a.roles.R).toContain("hub");
    });

    it("bento: two or more subgraphs holding most of the nodes", () => {
      const g = graph(["A", "B", "C", "D"], ["A>B", "C>D", "B>C"]);
      g.clusters = [
        { id: "S1", title: "Uno", titleWidth: 30, titleHeight: 20, order: 8 },
        { id: "S2", title: "Dos", titleWidth: 30, titleHeight: 20, order: 9 },
      ];
      g.nodes[0]!.parentId = g.nodes[1]!.parentId = "S1";
      g.nodes[2]!.parentId = g.nodes[3]!.parentId = "S2";
      expect(analyze(g).archetype).toBe("bento");
    });

    it("layered: anything else", () => {
      const g = graph(["A", "B", "C", "D"], ["A>B", "A>C", "B>D", "C>D"]);
      expect(analyze(g).archetype).toBe("layered");
    });
  });
});

const browser = testBrowser();

describe.skipIf(!browser && !browserRequired)("analyze on real diagrams", () => {
  let pool: BrowserPool;
  let page: Page;
  const config = mermaidConfig("neutral", "manrope", 14, undefined);
  const diagrams = (file: string) =>
    renderMarkdown(readFileSync(file, "utf8").replace(/\r\n/g, "\n")).mermaid.map((b) => b.source);
  const analyse = async (source: string) => {
    const g = await measure(page, source, "a", config);
    if ("error" in g) throw new Error(g.error);
    return analyze(g, parseDirectives(source));
  };

  beforeAll(async () => {
    pool = new BrowserPool();
    page = await openMermaidPage(await pool.get(), { font: "manrope", widthPx: 642, smart: true });
  });
  afterAll(async () => {
    await page?.close();
    await pool?.close();
  });

  it("finds the archetypes of the autofit corpus", async () => {
    const corpus = diagrams(fixture("mermaid-autofit.md"));
    const expected: Record<number, string> = {
      1: "serpentine", // 8-step chain
      4: "layered", // 6-step chain: too short to fold
      7: "bento",
      8: "bento",
      9: "hub",
      16: "serpentine",
    };
    for (const [n, archetype] of Object.entries(expected))
      expect((await analyse(corpus[Number(n) - 1]!)).archetype, `case ${n}`).toBe(archetype);
    const decision = await analyse(corpus[2]!);
    expect(decision.roles.B).toContain("decision");
    expect(Object.values(decision.edgeKinds).sort()).toEqual(
      expect.arrayContaining(["feedback", "negative", "positive"]),
    );
  });

  it("sees the training loop of the author's real cases as a ring", async () => {
    const real = diagrams(
      fileURLToPath(new URL("../docs/prototipos/mermaid_layout/casos-reales.md", import.meta.url)),
    );
    const loop = await analyse(real[2]!);
    expect(loop.archetype).toBe("flywheel");
    expect(loop.ring).toEqual(["P", "M", "R", "B", "T", "N"]);
    expect((await analyse(real[3]!)).sidecars).toEqual([]);
  });
});
