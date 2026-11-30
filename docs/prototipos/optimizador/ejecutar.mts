// Runs the B2 prototype (optimizador.mts) on a set of flowcharts and compares each result with
// the drawing the smart layout chooses today, by the criterion (render/mermaid-score.ts):
//   npx tsx docs/prototipos/optimizador/ejecutar.mts [file.md] [ids…]
// The file is the author's corpus by default (docs/prototipos/techo/etiquetas-autor.md, kept
// out of the repository); any Markdown file with flowcharts works. Writes, in a folder `salida`
// next to this file (also kept out): resultados.tsv and dibujos.json (both drawings of each
// diagram, for a gallery).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findBrowser } from "../../../src/browser/detect.ts";
import type { MermaidBlock } from "../../../src/markdown/env.ts";
import { mermaidThemeVariables } from "../../../src/render/antigravity.ts";
import { BrowserSession } from "../../../src/render/browser.ts";
import { measure, wellFormed } from "../../../src/render/mermaid-compose/index.ts";
import {
  flippedDirection,
  flowchartHeader,
  withDirection,
} from "../../../src/render/mermaid-fit.ts";
import { mermaidConfig, openMermaidPage, renderMermaid } from "../../../src/render/mermaid.ts";
import { compare, failures, measureDrawing } from "../../../src/render/mermaid-score.ts";
import { SUBGRAPH_TITLE_MARGIN } from "../../../src/render/mermaid-style.ts";
import { drawSketch, readEntries, type Entry } from "../techo/dibujo.mts";
import { optimize, sketchOf, withEqualSizes, type Placed } from "./optimizador.mts";

const here = dirname(fileURLToPath(import.meta.url));
const FIT = { width: 642, height: Math.round(((297 - 40 - 6) * 96) / 25.4) };
const FONT_PX = 14;
const file = process.argv[2] ?? join(here, "../techo/etiquetas-autor.md");
const only = new Set(process.argv.slice(3));

/** Flowcharts of a Markdown file: the corpus format (## dNN. title), or every mermaid block. */
function entries(path: string): Entry[] {
  const corpus = readEntries(path);
  if (corpus.length) return corpus;
  const text = readFileSync(path, "utf8").replace(/\r\n/g, "\n");
  return [...text.matchAll(/```mermaid\n([\s\S]*?)```/g)]
    .map((m, i) => ({ id: `m${i + 1}`, title: `diagrama ${i + 1}`, note: "", source: m[1]! }))
    .filter((e) => flowchartHeader(e.source));
}

/** Runs in the page: every node of a drawing, centre and size in the root user space. */
const READ_NODES = `(svgText) => {
  const host = document.createElement("div");
  document.body.appendChild(host);
  try {
    host.innerHTML = svgText;
    const svg = host.querySelector("svg");
    const inv = svg.getCTM().inverse();
    const out = [];
    for (const g of svg.querySelectorAll("g.node")) {
      const m = /flowchart-(.+)-\\d+$/.exec(g.id || "");
      if (!m) continue;
      const b = g.getBBox(), t = inv.multiply(g.getCTM());
      out.push({ id: m[1], x: t.a * (b.x + b.width / 2) + t.c * (b.y + b.height / 2) + t.e,
        y: t.b * (b.x + b.width / 2) + t.d * (b.y + b.height / 2) + t.f, w: b.width, h: b.height });
    }
    return out;
  } finally {
    host.remove();
  }
}`;

const session = await BrowserSession.open(findBrowser(process.env.MDRENDER_BROWSER));
const page = await openMermaidPage(session, { font: "manrope", widthPx: FIT.width, smart: true });
await page.evaluate(`globalThis.mdrReadNodes = ${READ_NODES};`);
const themeVariables = mermaidThemeVariables("antigravity");
const labelShift = (SUBGRAPH_TITLE_MARGIN.top + SUBGRAPH_TITLE_MARGIN.bottom) / 2;
const render = async (source: string, layout: "smart" | "classic") => {
  let contenders: { label: string; svg: string }[] = [];
  const t = Date.now();
  const [r] = await renderMermaid(session, [{ source, line: 1 } as MermaidBlock], {
    theme: "base",
    themeVariables,
    widthPx: FIT.width,
    fontPx: FONT_PX,
    pageHeightPx: FIT.height,
    layout,
    onContenders: (_, c) => (contenders = c),
  });
  const ms = Date.now() - t;
  if (!r || !("svg" in r)) return undefined;
  return {
    svg: r.svg,
    label: contenders.find((x) => x.svg === r.svg)?.label ?? "classic",
    wrap: r.layout?.wrap,
    ms,
  };
};

const rows: string[] = [
  [
    "id",
    "actual",
    "escala actual",
    "escala B",
    "retícula actual",
    "retícula B",
    "fallas B",
    "criterio",
    "plan: escala inicio → fin",
    "pasos",
    "probados",
    "ms classic",
    "ms B",
  ].join("\t"),
];
const drawings: Record<string, { actual: string; b: string; titulo: string }> = {};
for (const e of entries(file).filter((e) => !only.size || only.has(e.id))) {
  try {
    const classic = await render(e.source, "classic");
    const current = await render(e.source, "smart");
    if (!classic || !current) throw new Error("no drawing");
    const t = Date.now();
    // The sketch is read in the drawing's own direction (a turned classic is turned).
    const header = flowchartHeader(e.source)!;
    const source = current.label.startsWith("classic turned")
      ? withDirection(e.source, header, flippedDirection(header.direction))
      : e.source;
    // Labels wrapped at the width autofit chose for today's drawing.
    const config = mermaidConfig("base", "manrope", FONT_PX, current.wrap, themeVariables);
    const g = await measure(page, source, `${e.id}-g`, config);
    if ("error" in g || !wellFormed(g)) throw new Error("could not measure");
    const placed = (await page.evaluate(
      (svg: string) =>
        (globalThis as unknown as { mdrReadNodes(s: string): Placed[] }).mdrReadNodes(svg),
      current.svg,
    )) as Placed[];
    const known = new Set(g.nodes.map((n) => n.id));
    const start = sketchOf(placed.filter((p) => known.has(p.id)));
    const found = optimize(g, start, FIT, labelShift);
    if (!found) throw new Error("the realizer could not plan the start");
    const svg = await drawSketch(
      page,
      source,
      `${e.id}-b`,
      config,
      withEqualSizes(g, found.sketch),
      labelShift,
    );
    const ms = Date.now() - t;
    const [mc, mb] = [
      await measureDrawing(page, current.svg, FIT),
      await measureDrawing(page, svg, FIT),
    ];
    const verdict = compare(mc, mb, FIT.height);
    drawings[e.id] = { actual: current.svg, b: svg, titulo: e.title };
    rows.push(
      [
        e.id,
        current.label,
        mc.scale.toFixed(2),
        mb.scale.toFixed(2),
        mc.grid.toFixed(2),
        mb.grid.toFixed(2),
        failures(mb).join("; ") || "ok",
        verdict.challenger ? `B: ${verdict.why}` : `actual: ${verdict.why}`,
        `${found.start.scale.toFixed(2)} → ${found.score.scale.toFixed(2)}`,
        found.steps,
        found.tried,
        classic.ms,
        ms + current.ms,
      ].join("\t"),
    );
  } catch (error) {
    rows.push(`${e.id}\terror: ${(error as Error).message}`);
  }
  console.log(rows.at(-1));
}
await page.close();
await session.close();
const out = join(here, "salida");
if (!existsSync(out)) mkdirSync(out);
writeFileSync(join(out, "resultados.tsv"), rows.join("\n") + "\n");
writeFileSync(join(out, "dibujos.json"), JSON.stringify(drawings));
