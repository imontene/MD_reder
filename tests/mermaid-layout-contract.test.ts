/**
 * The contract between the smart layout and Mermaid (§12 of docs/ESPECIFICACION_MERMAID_LAYOUT.md):
 * the layouts mdrender registers measure and draw exactly as the plan says. A Mermaid update
 * that changes the functions it hands to layout algorithms fails here.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { renderMarkdown } from "../src/markdown/index.js";
import type { Page } from "puppeteer-core";
import { BrowserPool } from "../src/convert.js";
import type { BrowserSession } from "../src/render/browser.js";
import {
  composeDiagram,
  measure,
  place,
  wellFormed,
  type LayoutPlan,
  type MeasuredGraph,
} from "../src/render/mermaid-compose/index.js";
import {
  mermaidConfig,
  openMermaidPage,
  renderMermaid,
  type DiagramResult,
} from "../src/render/mermaid.js";
import { failures, measureDrawing } from "../src/render/mermaid-score.js";
import { finishDiagram } from "../src/render/mermaid-style.js";
import { browserRequired, testBrowser } from "./helpers.js";

const browser = testBrowser();
const CONFIG = mermaidConfig("neutral", "manrope", 14, undefined);
const ROOM = { width: 642, height: 949 };

const SHAPES = `flowchart TD
  A([Inicio]) -->|sí| B[/Entrada/]
  B -.-> C{¿Listo?}
  C ==> D[(Base)]
  D --- E((Fin))
  subgraph S[Grupo de pasos]
    F[[Subrutina]] --> G{{Preparar}}
  end
  E --> F`;

/** Node transforms, edge paths and label transforms of a drawn SVG, read in the page. */
const READ_BACK = `(svgText) => {
  const host = document.createElement("div");
  document.body.appendChild(host);
  try {
    host.innerHTML = svgText;
    const nodes = {};
    for (const g of host.querySelectorAll("g.node")) {
      const id = /flowchart-(.+)-\\d+$/.exec(g.id || "");
      const t = /translate\\(([^,]+),\\s*([^)]+)\\)/.exec(g.getAttribute("transform") || "");
      if (id && t) nodes[id[1]] = [Number(t[1]), Number(t[2])];
    }
    const labels = {};
    for (const g of host.querySelectorAll("g.edgeLabel")) {
      const inner = g.querySelector("[data-id]");
      const t = /translate\\(([^,]+),\\s*([^)]+)\\)/.exec(g.getAttribute("transform") || "");
      if (inner && t && g.textContent.trim()) labels[inner.getAttribute("data-id")] = [Number(t[1]), Number(t[2])];
    }
    const paths = [...host.querySelectorAll(".edgePaths path")];
    return {
      nodes,
      labels,
      paths: paths.length,
      arrowheads: paths.filter((p) => p.getAttribute("marker-end")).length,
      clusterHeads: host.querySelectorAll("path.cluster-head").length,
      gradients: host.querySelectorAll("linearGradient").length,
    };
  } finally {
    host.remove();
  }
}`;

interface ReadBack {
  nodes: Record<string, [number, number]>;
  labels: Record<string, [number, number]>;
  paths: number;
  arrowheads: number;
  clusterHeads: number;
  gradients: number;
}

/** A plan that puts each node on a grid and each subgraph around its nodes. */
function gridPlan(g: MeasuredGraph): LayoutPlan {
  const nodes: LayoutPlan["nodes"] = {};
  g.nodes.forEach(
    (n, i) => (nodes[n.id] = { x: 120 + (i % 3) * 220, y: 80 + Math.floor(i / 3) * 160 }),
  );
  const clusters: LayoutPlan["clusters"] = {};
  for (const c of g.clusters) {
    const inside = g.nodes.filter((n) => n.parentId === c.id);
    const xs = inside.flatMap((n) => [nodes[n.id]!.x - n.width / 2, nodes[n.id]!.x + n.width / 2]);
    const ys = inside.flatMap((n) => [
      nodes[n.id]!.y - n.height / 2,
      nodes[n.id]!.y + n.height / 2,
    ]);
    const [x0, x1, y0, y1] = [
      Math.min(...xs) - 20,
      Math.max(...xs) + 20,
      Math.min(...ys) - 50,
      Math.max(...ys) + 20,
    ];
    clusters[c.id] = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, width: x1 - x0, height: y1 - y0 };
  }
  const centre = (id: string) => nodes[id] ?? clusters[id]!;
  const edges: LayoutPlan["edges"] = {};
  for (const e of g.edges) {
    const [a, b] = [centre(e.from), centre(e.to)];
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    edges[e.id] = { points: [a, mid, b], curve: "linear", ...(e.label ? { label: mid } : {}) };
  }
  return { engine: "grid", nodes, clusters, edges, labelShift: 4.5, width: 700, height: 700 };
}

describe.skipIf(!browser && !browserRequired)("smart layout contract with Mermaid", () => {
  let pool: BrowserPool;
  let session: BrowserSession;
  let page: Page;
  const readBack = (svg: string) =>
    page.evaluate(`(${READ_BACK})(${JSON.stringify(svg)})`) as Promise<ReadBack>;

  beforeAll(async () => {
    pool = new BrowserPool();
    session = await pool.get();
    page = await openMermaidPage(session, { font: "manrope", widthPx: 642, smart: true });
  });
  afterAll(async () => {
    await page?.close();
    await pool?.close();
  });

  it("measures every node, title and edge label, the same way each time", async () => {
    const first = await measure(page, SHAPES, "m1", CONFIG);
    const second = await measure(page, SHAPES, "m2", CONFIG);
    expect(wellFormed(first)).toBe(true);
    expect(second).toEqual(first);
    const g = first as MeasuredGraph;
    expect(g.nodes.map((n) => n.id).sort()).toEqual(["A", "B", "C", "D", "E", "F", "G"]);
    for (const n of g.nodes) {
      expect(n.width, n.id).toBeGreaterThan(10);
      expect(n.height, n.id).toBeGreaterThan(10);
    }
    expect(g.edges.find((e) => e.label === "sí")!.labelWidth).toBeGreaterThan(0);
    expect(g.edges.find((e) => e.from === "D")!.type).toBe("arrow_open");
    expect(g.clusters[0]!.titleWidth).toBeGreaterThan(0);
    expect(g.nodes.find((n) => n.id === "F")!.parentId).toBe("S");
  });

  it("draws every node, subgraph, edge and label where the plan puts them", async () => {
    const g = (await measure(page, SHAPES, "m3", CONFIG)) as MeasuredGraph;
    const plan = gridPlan(g);
    const drawn = await place(page, SHAPES, "p1", CONFIG, plan);
    if ("error" in drawn) throw new Error(drawn.error);
    for (const n of g.nodes) {
      expect(drawn.placed.nodes[n.id]!.width, n.id).toBeCloseTo(n.width, 3);
      expect(drawn.placed.nodes[n.id]!.height, n.id).toBeCloseTo(n.height, 3);
    }
    expect(drawn.placed.clusters.S!.width).toBeCloseTo(plan.clusters.S!.width, 3);
    const svg = finishDiagram(drawn.svg);
    const back = await readBack(svg);
    for (const n of g.nodes)
      expect(back.nodes[n.id], n.id).toEqual([plan.nodes[n.id]!.x, plan.nodes[n.id]!.y]);
    expect(back.paths).toBe(g.edges.length);
    expect(back.arrowheads).toBe(g.edges.filter((e) => e.type !== "arrow_open").length);
    const labelled = g.edges.find((e) => e.label)!;
    expect(back.labels[labelled.id]![0]).toBeCloseTo(plan.edges[labelled.id]!.label!.x, 3);
    expect(back.labels[labelled.id]![1]).toBeCloseTo(plan.edges[labelled.id]!.label!.y, 3);
    // The finish still applies: gradients and the subgraph's header band.
    expect(back.gradients).toBeGreaterThan(0);
    expect(back.clusterHeads).toBe(1);
  });

  it("refuses a plan that misses a node, and the diagram can fall back", async () => {
    const g = (await measure(page, SHAPES, "m4", CONFIG)) as MeasuredGraph;
    const plan = gridPlan(g);
    delete plan.nodes.A;
    const drawn = await place(page, SHAPES, "p2", CONFIG, plan);
    expect("error" in drawn && drawn.error).toMatch(/no position for node A/);
  });

  it("folds a long chain into rows read left to right", async () => {
    const source =
      "flowchart RL\n" +
      Array.from({ length: 8 }, (_, i) => `  N${i}[Paso ${i}] --> N${i + 1}[Paso ${i + 1}]`).join(
        "\n",
      );
    const composed = await composeDiagram(page, source, "c1", CONFIG, ROOM, 4.5);
    if ("fallback" in composed) throw new Error(composed.fallback);
    expect(composed.engine).toMatch(/^serpentine/);
    const back = await readBack(composed.svg);
    expect(back.nodes.N1![0]).toBeGreaterThan(back.nodes.N0![0]);
    expect(back.paths).toBe(8);
  });

  describe("measuring a drawing for the choice (§5.3)", () => {
    const FIT = { width: 642, height: 949 };
    const DECISION =
      "flowchart TD\n  A{¿Listo?} -->|sí| B[Hacer]\n  A -->|no| C[Esperar]\n  B --> D[Fin]\n  C --> D";

    it("finds classic's drawing clean", async () => {
      const [classic] = await renderMermaid(session, [{ source: DECISION }], {
        widthPx: 642,
        pageHeightPx: 949,
      });
      if (!classic || "error" in classic) throw new Error("not rendered");
      const m = await measureDrawing(page, classic.svg, FIT);
      expect(failures(m)).toEqual([]);
      expect(m.scale).toBe(1);
      expect(m.contact).toBe(0);
      expect(m.balance).toBeLessThanOrEqual(0);
      expect(m.balance).toBeGreaterThan(-1);
      expect(m.economy).toBeCloseTo(-m.printedHeight / 949, 5);
      // Without pages, the height does not limit the scale.
      const html = await measureDrawing(page, classic.svg, { width: 642, height: Infinity });
      expect(html.scale).toBe(1);
      expect(html.economy).toBe(0);
    });

    it("counts overlapping nodes, edges through nodes and arrows short of their node", async () => {
      const g = (await measure(page, DECISION, "m5", CONFIG)) as MeasuredGraph;
      const plan = gridPlan(g);
      // C on top of B; the edge B → D drawn exact, stopping 40 px short of D.
      plan.nodes.C = { ...plan.nodes.B! };
      const [b, d] = [plan.nodes.B!, plan.nodes.D!];
      const short = { x: d.x, y: d.y - 80 };
      const bd = g.edges.find((e) => e.from === "B" && e.to === "D")!;
      plan.edges[bd.id] = {
        points: [{ x: b.x, y: b.y + 25 }, { x: b.x, y: (b.y + short.y) / 2 }, short],
        exact: true,
      };
      const drawn = await place(page, DECISION, "p3", CONFIG, plan);
      if ("error" in drawn) throw new Error(drawn.error);
      const m = await measureDrawing(page, finishDiagram(drawn.svg), FIT);
      expect(m.nodeOverlaps).toBeGreaterThan(0);
      expect(m.looseEnds).toBeGreaterThan(0);
      expect(failures(m).join("; ")).toMatch(/overlapping node pair.*edge end/);
    });
  });

  describe("in renderMermaid", () => {
    const render = async (sources: string[]) =>
      renderMermaid(
        session,
        sources.map((source) => ({ source })),
        {
          widthPx: 642,
          pageHeightPx: 949,
          layout: "smart",
        },
      );
    const ok = (r: DiagramResult | undefined) => {
      if (!r || "error" in r) throw new Error(`not rendered: ${JSON.stringify(r)}`);
      return r;
    };
    const chain = (n: number) =>
      "flowchart LR\n" +
      Array.from({ length: n }, (_, i) => `  N${i}[Paso ${i} del proceso] --> N${i + 1}`).join(
        "\n",
      );

    it("uses the smart drawing when it prints as large and much shorter", async () => {
      const [result] = await render([chain(8)]);
      const smart = ok(result).smart!;
      expect(smart.used).toBe(true);
      if (smart.used) expect(smart.height).toBeLessThan(smart.baseHeight);
    });

    it("keeps classic, with the reason, for what it cannot place or was told", async () => {
      const results = (
        await render([
          "flowchart TD\n  subgraph S\n    subgraph T\n      A --> B\n    end\n  end",
          "%% @layout: classic\n" + chain(8),
          `%%{init: {"flowchart": {"wrappingWidth": 150}}}%%\n${chain(8)}`,
        ])
      ).map((r) => ok(r).smart);
      expect(results[0]).toMatchObject({ used: false });
      // The engines cannot place it; classic turned may still be weighed against classic.
      expect(results[0]!.used || results[0]!.reason).toMatch(/nested subgraphs \(later\)/);
      expect(results.slice(1)).toEqual([
        { used: false, reason: "%% @layout: classic" },
        { used: false, reason: "configured by the author" },
      ]);
    });

    it("uses the smart drawing when the author asks for it", async () => {
      const [result] = await render(["%% @layout: smart\nflowchart TD\n  A --> B --> C"]);
      expect(ok(result).smart?.used).toBe(true);
    });

    it("leaves a tree or a chain that fits as written to the layers, unless asked", async () => {
      const tree =
        "flowchart TD\n  R[Raíz] --> A[Uno]\n  R --> B[Dos]\n  R --> C[Tres]\n  R --> D[Cuatro]";
      const column =
        "flowchart TD\n" +
        Array.from({ length: 9 }, (_, i) => `  N${i}[Paso ${i}] --> N${i + 1}[Paso ${i + 1}]`).join(
          "\n",
        );
      const [asTree, asColumn, asHub] = await render([
        "%% @layout: smart\n" + tree,
        "%% @layout: smart\n" + column,
        "%% @archetype: hub\n" + tree,
      ]);
      const engine = (r: DiagramResult | undefined) => {
        const smart = ok(r).smart!;
        return smart.used ? smart.engine : smart.reason;
      };
      expect(engine(asTree)).toMatch(
        /^layered \(ELK TB\) for a hub diagram \(it fits as written\)/,
      );
      expect(engine(asColumn)).toMatch(
        /^layered \(ELK TB\) for a serpentine diagram \(it fits as written\)/,
      );
      expect(engine(asHub)).toMatch(/^hub /);
    });

    it("draws the author's training loop as a ring", async () => {
      const file = fileURLToPath(
        new URL("../docs/prototipos/mermaid_layout/casos-reales.md", import.meta.url),
      );
      const source = renderMarkdown(readFileSync(file, "utf8").replace(/\r\n/g, "\n")).mermaid[2]!
        .source;
      const [result] = await render([source]);
      const smart = ok(result).smart!;
      expect(smart.used).toBe(true);
      if (smart.used) {
        // The ring with boxes of one size (render/mermaid-equal.ts).
        expect(smart.engine).toBe("flywheel 6, equal boxes");
        expect(smart.height).toBeLessThan(smart.baseHeight);
        // A tall ring with labels in two or three lines: about 0.69 here, where a wide ring
        // with one-line labels printed at about 0.5.
        expect(smart.scale).toBeGreaterThan(0.65);
      }
    });

    it("leaves other diagram types alone", async () => {
      const [sequence, pie] = await render(["sequenceDiagram\n  A->>B: hola", 'pie\n  "a": 1']);
      expect(ok(sequence).smart).toBeUndefined();
      expect(ok(pie).smart).toBeUndefined();
    });
  });
});
