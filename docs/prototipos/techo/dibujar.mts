// Draws the diagrams of bocetos.json with the sketch realizer (boceto.mts) for the author to
// check that each sketch says what their description says. Writes revision.html next to this
// file: for each diagram, the author's description, the sketch drawing and, for reference,
// the current smart drawing, each in an A4 text column.
//   npx tsx docs/prototipos/techo/dibujar.mts [etiquetas file] [ids…]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findBrowser } from "../../../src/browser/detect.ts";
import { escapeHtml } from "../../../src/html.ts";
import { mermaidThemeVariables } from "../../../src/render/antigravity.ts";
import { BrowserSession } from "../../../src/render/browser.ts";
import { fontFaceCss } from "../../../src/render/fonts.ts";
import { mermaidConfig, openMermaidPage, renderMermaid } from "../../../src/render/mermaid.ts";
import { finishDiagram, SUBGRAPH_TITLE_MARGIN } from "../../../src/render/mermaid-style.ts";
import { failures, measureDrawing } from "../../../src/render/mermaid-score.ts";
import { measure, place, wellFormed } from "../../../src/render/mermaid-compose/index.ts";
import type { MermaidBlock } from "../../../src/markdown/env.ts";
import { loadSketches, planSketch } from "./boceto.mts";

const here = dirname(fileURLToPath(import.meta.url));
const FIT = { width: 642, height: Math.round(((297 - 40 - 6) * 96) / 25.4) };
const FONT_PX = 14;
const STRUCTURE = /^\s*%%\s*@(archetype|spine|sidecar|nota)\s*:/i;

const labelsFile = process.argv[2] ?? join(here, "etiquetas-autor.md");
const only = new Set(process.argv.slice(3));
const text = readFileSync(labelsFile, "utf8").replace(/\r\n/g, "\n");
const sketches = loadSketches(here);

interface Entry {
  id: string;
  title: string;
  note: string;
  source: string;
}
const entries: Entry[] = [];
for (const m of text.matchAll(/^## (d\d+)\. (.*?)\n[\s\S]*?```mermaid\n([\s\S]*?)```/gm)) {
  const [, id, title, body] = m as unknown as [string, string, string, string];
  if (!sketches[id] || (only.size && !only.has(id))) continue;
  const lines = body.split("\n");
  const note = lines
    .filter((l) => /@nota:/.test(l))
    .map((l) => l.split("@nota:")[1]!.trim())
    .join(" ");
  entries.push({ id, title, note, source: lines.filter((l) => !STRUCTURE.test(l)).join("\n") });
}

const session = await BrowserSession.open(findBrowser(process.env.MDRENDER_BROWSER));
const page = await openMermaidPage(session, { font: "manrope", widthPx: FIT.width, smart: true });
const themeVariables = mermaidThemeVariables("antigravity");
const config = mermaidConfig("base", "manrope", FONT_PX, undefined, themeVariables);
const labelShift = (SUBGRAPH_TITLE_MARGIN.top + SUBGRAPH_TITLE_MARGIN.bottom) / 2;
const sections: string[] = [];
const report: string[] = [];
for (const e of entries) {
  let sketchSvg: string;
  try {
    const g = await measure(page, e.source, `${e.id}-m`, config);
    if ("error" in g || !wellFormed(g)) throw new Error("error" in g ? g.error : "bad graph");
    // Mermaid may draw a box it is given a width for larger than measured (it wraps the label
    // again): plan again with the sizes it drew, until they settle (five passes at most).
    let sized = g;
    let plan = planSketch(sized, sketches[e.id]!, labelShift);
    let drawn = await place(page, e.source, `${e.id}-b0`, config, plan);
    const bias: Record<string, number> = {};
    for (let pass = 1; pass < 5 && !("error" in drawn); pass++) {
      const placed = drawn.placed.nodes;
      const changed = sized.nodes.some(
        (n) =>
          Math.abs((placed[n.id]?.width ?? n.width) - n.width) > 0.5 ||
          Math.abs((placed[n.id]?.height ?? n.height) - n.height) > 0.5,
      );
      if (!changed) break;
      // Mermaid pads a long label on top of the width asked: ask that much less next time.
      for (const [id, asked] of Object.entries(plan.sizes ?? {}))
        bias[id] =
          (bias[id] ?? 0) + (placed[id]?.width ?? asked.width) - asked.width - (bias[id] ?? 0);
      sized = { ...sized, nodes: sized.nodes.map((n) => ({ ...n, ...(placed[n.id] ?? {}) })) };
      plan = planSketch(sized, sketches[e.id]!, labelShift, true, bias);
      drawn = await place(page, e.source, `${e.id}-b${pass}`, config, plan);
    }
    if ("error" in drawn) throw new Error(drawn.error);
    sketchSvg = finishDiagram(drawn.svg);
    const m = await measureDrawing(page, sketchSvg, FIT);
    const bad = failures(m);
    report.push(`${e.id}\t${m.scale.toFixed(2)}\t${bad.join("; ") || "ok"}`);
  } catch (error) {
    sketchSvg = `<p class="error">${escapeHtml(String((error as Error).message ?? error))}</p>`;
  }
  const [smart] = await renderMermaid(
    session,
    [
      {
        source: e.source.replace(/^(\s*(?:flowchart|graph)\b.*)$/m, "$1\n%% @layout: smart"),
        line: 1,
      } as MermaidBlock,
    ],
    {
      theme: "base",
      themeVariables,
      widthPx: FIT.width,
      fontPx: FONT_PX,
      pageHeightPx: FIT.height,
      layout: "smart",
    },
  );
  const smartSvg = smart && "svg" in smart ? smart.svg : "";
  const engine = smart && "smart" in smart && smart.smart?.used ? smart.smart.engine : "";
  sections.push(`<section>
<h2>${escapeHtml(e.id)}. ${escapeHtml(e.title)}</h2>
<p class="note">${escapeHtml(e.note)}</p>
<div class="pair"><figure><figcaption>Boceto (según la descripción)</figcaption><div class="col">${sketchSvg}</div></figure>
<figure><figcaption>Smart actual${engine ? ` (${escapeHtml(engine)})` : ""}</figcaption><div class="col">${smartSvg}</div></figure></div>
</section>`);
}
await page.close();
await session.close();

writeFileSync(
  join(here, "revision.html"),
  `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Revisión de bocetos</title>
<style>${fontFaceCss("manrope")}
body { font-family: Manrope, sans-serif; margin: 24px; color: #1d2433; }
section { margin-bottom: 48px; border-top: 1px solid #ccd; padding-top: 12px; }
.note { max-width: 1320px; line-height: 1.45; }
.pair { display: flex; gap: 24px; flex-wrap: wrap; }
.col { width: ${FIT.width}px; max-height: ${FIT.height}px; border: 1px solid #dde; padding: 8px; overflow: hidden; }
.col svg { max-width: 100%; max-height: ${FIT.height - 16}px; height: auto; }
figcaption { font-weight: 600; margin-bottom: 6px; }
.error { color: #b00; }
foreignObject p { margin: 0; }
</style></head><body><h1>Revisión de bocetos</h1>
${sections.join("\n")}
</body></html>`,
);
writeFileSync(join(here, "revision.tsv"), "id\tescala\tcondiciones\n" + report.join("\n") + "\n");
console.log(`${sections.length} diagramas en revision.html; condiciones en revision.tsv`);
