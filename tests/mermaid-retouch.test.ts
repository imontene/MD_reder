/**
 * Touches to the drawings of the smart layout (render/mermaid-retouch.ts): islands in reading
 * order, small signs in small circles, edge labels that clear nodes, bridges where edges cross.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Page } from "puppeteer-core";
import { BrowserPool } from "../src/convert.js";
import type { BrowserSession } from "../src/render/browser.js";
import { BRIDGES, CLEAR_LABELS } from "../src/render/mermaid-retouch.js";
import { openMermaidPage, renderMermaid } from "../src/render/mermaid.js";
import type { MermaidBlock } from "../src/markdown/env.js";
import { browserRequired, testBrowser } from "./helpers.js";

const browser = testBrowser();

/** Two subgraphs no edge joins, written "Primero" then "Segundo". */
const ISLANDS = `flowchart TD
  subgraph P["Primero"]
    direction LR
    P1[Uno] --> P2[Dos] --> P3[Tres]
  end
  subgraph S["Segundo"]
    direction LR
    S1[Cuatro] --> S2[Cinco] --> S3[Seis] --> S4[Siete]
  end`;

/** Boxes no edge joins, in one subgraph, written in order. */
const LIST = `flowchart LR
  subgraph L["Lista"]
    N1["Plano 1"]
    N2["Plano 2"]
    N3["Plano 3"]
    N4["Plano 4"]
    N5["Plano 5"]
  end`;

const SIGN = `flowchart LR
  A[Entrada] --> C[Conv] --> S(("+"))
  A -->|atajo| S
  S --> B[Salida]`;

/** Positions read back in the page: frame titles, node ids, circle radius. */
const READ = `(svgText) => {
  const host = document.createElement("div");
  document.body.appendChild(host);
  try {
    host.innerHTML = svgText;
    const svg = host.querySelector("svg");
    const inv = svg.getCTM().inverse();
    const at = (el) => { const b = el.getBBox(), m = inv.multiply(el.getCTM()); return { x: b.x + b.width / 2 + m.e, y: b.y + b.height / 2 + m.f }; };
    const frames = [...svg.querySelectorAll("g.cluster")].map((g) => ({ title: g.textContent.trim(), ...at(g.querySelector(":scope > rect")) }));
    const nodes = [...svg.querySelectorAll("g.node")].map((g) => ({ id: (/flowchart-(.+)-\\d+$/.exec(g.id) || [])[1], ...at(g) }));
    const circle = svg.querySelector("g.node circle.label-container");
    return { frames, nodes, r: circle ? Number(circle.getAttribute("r")) : 0 };
  } finally {
    host.remove();
  }
}`;

interface Read {
  frames: { title: string; x: number; y: number }[];
  nodes: { id: string; x: number; y: number }[];
  r: number;
}

/** Reading order: top to bottom, then left to right. */
const reading = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.abs(a.y - b.y) < 2 ? a.x - b.x : a.y - b.y;

describe.skipIf(!browser && !browserRequired)("touches to the smart layout's drawings", () => {
  let pool: BrowserPool;
  let session: BrowserSession;
  let page: Page;

  beforeAll(async () => {
    pool = new BrowserPool();
    session = await pool.get();
    page = await openMermaidPage(session, { font: "manrope", widthPx: 642, smart: true });
    await page.evaluate(`globalThis.mdrTestRead = ${READ};`);
  });
  afterAll(async () => {
    await page?.close();
    await pool?.close();
  });

  const draw = async (source: string, layout: "smart" | "classic" = "smart") => {
    const [result] = await renderMermaid(session, [{ source, line: 1 } as MermaidBlock], {
      layout,
      pageHeightPx: 949,
    });
    if (!result || !("svg" in result)) throw new Error("no drawing");
    return (await page.evaluate(
      (svg: string) => (globalThis as unknown as { mdrTestRead(s: string): Read }).mdrTestRead(svg),
      result.svg,
    )) as Read;
  };

  it("puts subgraphs no edge joins in the order they are written", async () => {
    const { frames } = await draw(ISLANDS);
    expect([...frames].sort(reading).map((f) => f.title)).toEqual(["Primero", "Segundo"]);
  });

  it("puts boxes no edge joins in the order they are written", async () => {
    const { nodes } = await draw(LIST);
    expect([...nodes].sort(reading).map((n) => n.id)).toEqual(["N1", "N2", "N3", "N4", "N5"]);
  });

  it("draws a short sign in a small circle", async () => {
    const smart = (await draw(SIGN)).r;
    expect(smart).toBeLessThan(30);
    // Classic keeps Mermaid's circle: since Mermaid 12.2 it fits the sign, with more room around
    // it (r ≈ 27 px for a "+"; 93 px before, with every label at least 120 px wide).
    const classic = (await draw(SIGN, "classic")).r;
    expect(classic).toBeGreaterThan(smart + 4);
    expect(classic).toBeLessThan(40);
  });

  it("moves an edge label off a node, along its edge", async () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" aria-roledescription="flowchart-v2">
      <g class="nodes"><g class="node" id="t-flowchart-A-0" transform="translate(100, 100)"><rect x="-50" y="-20" width="100" height="40"></rect></g></g>
      <g class="edgePaths"><path class="flowchart-link" data-id="L_A_B_0" d="M20,110L380,110"></path></g>
      <g class="edgeLabels"><g class="edgeLabel" transform="translate(100, 110)"><g class="label" data-id="L_A_B_0" transform="translate(-30, -10)"><rect width="60" height="20"></rect><text y="15">sí</text></g></g></g>
    </svg>`;
    const out = await page.evaluate(
      (fn: string, text: string) => {
        const moved = (0, eval)(fn)(text) as string;
        return /class="edgeLabel" transform="translate\(([-\d.]+), ([-\d.]+)\)"/
          .exec(moved)!
          .slice(1);
      },
      CLEAR_LABELS,
      svg,
    );
    const [x, y] = out.map(Number) as [number, number];
    // Clear of the node (x 50–150, y 80–120) and still on or beside its edge.
    expect(x - 30 >= 152 || x + 30 <= 48 || y - 10 >= 122 || y + 10 <= 78).toBe(true);
    expect(Math.abs(y - 110)).toBeLessThan(30);
  });

  /** A level and an upright edge that cross at (200, 150), and two that meet at a node. */
  const crossing = (
    level: string,
    upright: string,
  ) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" aria-roledescription="flowchart-v2">
      <g class="nodes"><g class="node" id="t-flowchart-N-0" transform="translate(350, 250)"><rect x="-20" y="-20" width="40" height="40"></rect></g></g>
      <g class="edgePaths">
        <path class="flowchart-link" data-id="L_level" d="${level}" style="stroke-dasharray: 0 0 352 8"></path>
        <path class="flowchart-link" data-id="L_upright" d="${upright}"></path>
        <path class="flowchart-link" data-id="L_in1" d="M300,250L330,250"></path>
        <path class="flowchart-link" data-id="L_in2" d="M350,200L350,230"></path>
      </g></svg>`;
  const bridge = (svg: string) =>
    page.evaluate(
      (fn: string, text: string) => {
        const host = document.createElement("div");
        host.innerHTML = (0, eval)(fn)(text) as string;
        document.body.appendChild(host);
        try {
          const out: Record<string, { d: string; style: string; len: number }> = {};
          for (const p of host.querySelectorAll("path"))
            out[p.getAttribute("data-id")!] = {
              d: p.getAttribute("d")!,
              style: p.getAttribute("style") ?? "",
              len: (p as SVGPathElement).getTotalLength(),
            };
          return out;
        } finally {
          host.remove();
        }
      },
      BRIDGES,
      svg,
    );

  it("makes the level edge leap over the upright one where they cross", async () => {
    const out = await bridge(crossing("M20,150L380,150", "M200,20L200,280"));
    expect(out.L_level!.d).toMatch(/A6,6 0 0 1 206,150/);
    expect(out.L_upright!.d).toBe("M200,20L200,280");
    // The arrowhead's room stays at the end of the longer path.
    const dash = /0 0 ([\d.]+) 8/.exec(out.L_level!.style)!;
    expect(Number(dash[1])).toBeCloseTo(out.L_level!.len - 8, 1);
    // Edges that only meet at a node are left alone.
    expect(out.L_in1!.d).toBe("M300,250L330,250");
  });

  it("leaves curves and shallow crossings alone", async () => {
    // The level edge curves where they cross: the upright one leaps instead, to the left.
    const curved = await bridge(crossing("M20,150C120,100 280,200 380,150", "M200,20L200,280"));
    expect(curved.L_level!.d).not.toMatch(/A/);
    expect(curved.L_upright!.d).toMatch(/A6,6 0 0 0 200,156/);
    const shallow = await bridge(crossing("M20,150L380,150", "M20,140L380,160"));
    expect(Object.values(shallow).some((p) => /A/.test(p.d))).toBe(false);
  });
});
