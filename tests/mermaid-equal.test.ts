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
