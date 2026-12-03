/**
 * Boxes of one size in the smart layout (render/mermaid-equal.ts): the sizes asked for, the
 * source and CSS that ask for them, and the drawings Mermaid makes with them.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Page } from "puppeteer-core";
import { BrowserPool } from "../src/convert.js";
import type { BrowserSession } from "../src/render/browser.js";
import { parseDirectives } from "../src/render/mermaid-compose/index.js";
import {
  equalHeights,
  equalWidths,
  mergeSizing,
  readBoxes,
  sizedDiagram,
  type Box,
} from "../src/render/mermaid-equal.js";
import { openMermaidPage, renderMermaid } from "../src/render/mermaid.js";
import type { MermaidBlock } from "../src/markdown/env.js";
import { browserRequired, testBrowser } from "./helpers.js";

/** A box with a 16 px margin around its label on each side (Mermaid's rectangles). */
const box = (id: string, x: number, y: number, width: number, height = 45): Box => ({
  id,
  x,
  y,
  width,
  height,
  labelWidth: width - 32,
  labelHeight: height - 24,
});

describe("equalWidths", () => {
  const boxes = [box("A", 100, 50, 120), box("B", 100, 150, 300), box("C", 400, 150, 200)];

  it("gives every box the width of the widest", () => {
    expect(equalWidths(boxes, 400)).toEqual({ A: { width: 268 }, C: { width: 268 } });
  });

  it("never asks a label for more than the wrapping width", () => {
    expect(equalWidths(boxes, 200)).toEqual({ A: { width: 200 }, C: { width: 200 } });
  });

  it("can equal only the boxes in a line, in a row, or none", () => {
    // A and B share a column; B and C a row.
    expect(equalWidths([...boxes, box("D", 100, 250, 300)], 400, "rows")).toEqual({
      C: { width: 268 },
    });
    const lined = [box("A", 100, 50, 120), box("B", 100, 150, 300), box("E", 700, 50, 90)];
    expect(equalWidths(lined, 400, "lines")).toEqual({
      A: { width: 268 },
      E: { width: 88 },
    });
    expect(equalWidths(boxes, 400, "none")).toEqual({});
  });

  it("leaves boxes that are already equal, or alone", () => {
    expect(equalWidths([box("A", 0, 0, 120), box("B", 0, 100, 120.5)], 400)).toEqual({});
    expect(equalWidths([box("A", 0, 0, 120)], 400)).toEqual({});
  });
});

describe("equalHeights", () => {
  it("gives the boxes of a row the height of the tallest", () => {
    const boxes = [
      box("A", 100, 50, 200, 45),
      box("B", 400, 50, 200, 66),
      box("C", 100, 150, 200, 87),
    ];
    expect(equalHeights(boxes)).toEqual({ A: { height: 42 } });
  });
});

describe("sizedDiagram", () => {
  it("gives each sized box a class and its label a minimum size", () => {
    const sizing = mergeSizing({ A: { width: 120 } }, { A: { height: 40 }, B: { height: 30.123 } });
    const { source, css } = sizedDiagram("flowchart TD\n  A --> B\n\n", sizing);
    expect(source).toBe("flowchart TD\n  A --> B\nclass A mdrSize0\nclass B mdrSize1\n");
    expect(css).toContain(".node.mdrSize0 .nodeLabel{display:inline-flex;");
    expect(css).toContain("min-width:120px;min-height:40px;");
    expect(css).toContain(".node.mdrSize1 .nodeLabel{");
    expect(css).toContain("min-height:30.12px;}");
  });

  it("leaves the source as it is when nothing is sized", () => {
    expect(sizedDiagram("flowchart TD\nA", {})).toEqual({ source: "flowchart TD\nA", css: "" });
  });
});

describe("the @boxes directive", () => {
  it("reads equal and natural", () => {
    expect(parseDirectives("%% @boxes: natural").boxes).toBe("natural");
    expect(parseDirectives("%% @boxes: Equal").boxes).toBe("equal");
    expect(parseDirectives("%% @boxes: big").ignored).toEqual(["%% @boxes: big"]);
  });
});

const browser = testBrowser();

/** Too long to print well turned: classic, as written, competes with the engines. */
const CHAIN = `flowchart TD
  A[Inicio] --> B[Una caja con un texto bastante más largo]
  B --> C[Medir] --> D[Comparar con la versión anterior] --> E[Decidir] --> F[Fin]`;

describe.skipIf(!browser && !browserRequired)("boxes of one size in the smart layout", () => {
  let pool: BrowserPool;
  let session: BrowserSession;
  let page: Page;

  beforeAll(async () => {
    pool = new BrowserPool();
    session = await pool.get();
    page = await openMermaidPage(session, { font: "manrope", widthPx: 642, smart: true });
  });
  afterAll(async () => {
    await page?.close();
    await pool?.close();
  });

  const draw = async (source: string) => {
    const [result] = await renderMermaid(session, [{ source, line: 1 } as MermaidBlock], {
      layout: "smart",
      pageHeightPx: 949,
    });
    if (!result || !("svg" in result)) throw new Error("no drawing");
    return { result, widths: (await readBoxes(page, result.svg)).map((b) => b.width) };
  };

  it("draws the rectangles of a flowchart with one width", async () => {
    const { result, widths } = await draw(CHAIN);
    expect(widths).toHaveLength(6);
    for (const w of widths) expect(w).toBeCloseTo(Math.max(...widths), 0);
    const engine = result.smart?.used ? result.smart.engine : result.smart?.reason;
    expect(result.svg).toContain("mdrSize");
    expect(engine ?? "").not.toContain("natural");
  });

  it("keeps each box as its label needs with %% @boxes: natural", async () => {
    const { result, widths } = await draw(CHAIN.replace("\n", "\n%% @boxes: natural\n"));
    expect(new Set(widths.map(Math.round)).size).toBeGreaterThan(1);
    expect(result.svg).not.toContain("mdrSize");
  });

  it("leaves the classic layout as Mermaid draws it", async () => {
    const [result] = await renderMermaid(session, [{ source: CHAIN, line: 1 } as MermaidBlock]);
    expect(result && "svg" in result && result.svg).not.toContain("mdrSize");
  });
});

/** Two subgraphs side by side, one with more steps than the other. */
const FRAMES = `flowchart LR
  subgraph A[Primera parte]
    direction TB
    A1[Uno] --> A2[Dos] --> A3[Tres] --> A4[Cuatro]
  end
  subgraph B[Segunda parte]
    direction TB
    B1[Uno] --> B2[Dos]
  end
  A --> B`;

/** Frame boxes of a drawing (top, bottom, left, right), read in the page. */
const READ_FRAMES = `(svgText) => {
  const host = document.createElement("div");
  document.body.appendChild(host);
  try {
    host.innerHTML = svgText;
    const svg = host.querySelector("svg");
    const inv = svg.getCTM().inverse();
    return [...svg.querySelectorAll("g.cluster > rect")].map((r) => {
      const b = r.getBBox(), m = inv.multiply(r.getCTM());
      return { y0: b.y + m.f, y1: b.y + b.height + m.f, x0: b.x + m.e, x1: b.x + b.width + m.e };
    });
  } finally {
    host.remove();
  }
}`;

describe.skipIf(!browser && !browserRequired)("subgraphs as one block in the smart layout", () => {
  let pool: BrowserPool;
  let session: BrowserSession;
  let page: Page;

  beforeAll(async () => {
    pool = new BrowserPool();
    session = await pool.get();
    page = await openMermaidPage(session, { font: "manrope", widthPx: 642, smart: true });
    await page.evaluate(`globalThis.mdrReadFrames = ${READ_FRAMES};`);
  });
  afterAll(async () => {
    await page?.close();
    await pool?.close();
  });

  const frames = async (layout: "smart" | "classic") => {
    const [result] = await renderMermaid(session, [{ source: FRAMES, line: 1 } as MermaidBlock], {
      layout,
      pageHeightPx: 949,
    });
    if (!result || !("svg" in result)) throw new Error("no drawing");
    return (await page.evaluate(
      (svg: string) =>
        (
          globalThis as unknown as {
            mdrReadFrames(s: string): { y0: number; y1: number; x0: number; x1: number }[];
          }
        ).mdrReadFrames(svg),
      result.svg,
    )) as { y0: number; y1: number; x0: number; x1: number }[];
  };

  it("gives subgraphs side by side one top and one bottom", async () => {
    const [a, b] = await frames("smart");
    expect(a && b).toBeTruthy();
    const sideBySide = a!.x1 <= b!.x0 || b!.x1 <= a!.x0;
    if (sideBySide) {
      expect(a!.y0).toBeCloseTo(b!.y0, 0);
      expect(a!.y1).toBeCloseTo(b!.y1, 0);
    } else {
      // Stacked (the smart layout may turn the diagram): one left and one right edge.
      expect(a!.x0).toBeCloseTo(b!.x0, 0);
      expect(a!.x1).toBeCloseTo(b!.x1, 0);
    }
  });

  it("leaves them as Mermaid draws them in the classic layout", async () => {
    const [a, b] = await frames("classic");
    expect(Math.abs(a!.y1 - a!.y0 - (b!.y1 - b!.y0))).toBeGreaterThan(20);
  });
});
