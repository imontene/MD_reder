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
import { measure, place, wellFormed } from "../../../src/render/mermaid-compose/index.ts";
import type { MermaidBlock } from "../../../src/markdown/env.ts";
import { planSketch, type Sketch } from "./boceto.mts";

const here = dirname(fileURLToPath(import.meta.url));
const FIT = { width: 642, height: Math.round(((297 - 40 - 6) * 96) / 25.4) };
const FONT_PX = 14;
const STRUCTURE = /^\s*%%\s*@(archetype|spine|sidecar|nota)\s*:/i;

const labelsFile = process.argv[2] ?? join(here, "etiquetas-autor.md");
const only = new Set(process.argv.slice(3));
const text = readFileSync(labelsFile, "utf8").replace(/\r\n/g, "\n");
const sketches = JSON.parse(readFileSync(join(here, "bocetos.json"), "utf8")) as Record<
  string,
  Sketch
>;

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
for (const e of entries) {
  let sketchSvg: string;
  try {
    const g = await measure(page, e.source, `${e.id}-m`, config);
    if ("error" in g || !wellFormed(g)) throw new Error("error" in g ? g.error : "bad graph");
    const plan = planSketch(g, sketches[e.id]!, labelShift);
    const drawn = await place(page, e.source, `${e.id}-b`, config, plan);
    if ("error" in drawn) throw new Error(drawn.error);
    sketchSvg = finishDiagram(drawn.svg);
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
console.log(`${sections.length} diagramas en revision.html`);
