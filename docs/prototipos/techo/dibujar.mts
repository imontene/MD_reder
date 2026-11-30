// Draws the diagrams of bocetos.json with the sketch realizer (boceto.mts) for the author to
// check that each sketch says what their description says. Writes revision.html next to this
// file: for each diagram, the author's description, the sketch drawing and, for reference,
// the current smart drawing, each in an A4 text column.
//   npx tsx docs/prototipos/techo/dibujar.mts [etiquetas file] [ids…]
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findBrowser } from "../../../src/browser/detect.ts";
import { escapeHtml } from "../../../src/html.ts";
import { mermaidThemeVariables } from "../../../src/render/antigravity.ts";
import { BrowserSession } from "../../../src/render/browser.ts";
import { fontFaceCss } from "../../../src/render/fonts.ts";
import { mermaidConfig, openMermaidPage, renderMermaid } from "../../../src/render/mermaid.ts";
import { SUBGRAPH_TITLE_MARGIN } from "../../../src/render/mermaid-style.ts";
import { failures, measureDrawing } from "../../../src/render/mermaid-score.ts";
import type { MermaidBlock } from "../../../src/markdown/env.ts";
import { loadSketches } from "./boceto.mts";
import { drawSketch, FIT, FONT_PX, readEntries } from "./dibujo.mts";

const here = dirname(fileURLToPath(import.meta.url));
const labelsFile = process.argv[2] ?? join(here, "etiquetas-autor.md");
const only = new Set(process.argv.slice(3));
const sketches = loadSketches(here);
const entries = readEntries(labelsFile).filter(
  (e) => sketches[e.id] && (!only.size || only.has(e.id)),
);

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
    sketchSvg = await drawSketch(page, e.source, e.id, config, sketches[e.id]!, labelShift);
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
