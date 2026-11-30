// Third round of the blind gallery: the ceiling experiment (§2.6 of
// docs/IDEACION_IA_ESTRUCTURA_Y_OPTIMIZADOR.md). For each of the author's diagrams, the drawing
// of its sketch (what the author's description asks for, drawn by boceto.mts) against what the
// smart layout draws today, both on A4 with the antigravity theme:
//   npx tsx docs/prototipos/techo/galeria.mts
// Writes ronda3/pagina/ (index.html, pares.json, fuentes.css: what is published) and
// ronda3/clave.json (which drawing is A and which is B, with its measures). Both stay out of the
// repository: they carry the author's diagrams.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findBrowser } from "../../../src/browser/detect.ts";
import type { MermaidBlock } from "../../../src/markdown/env.ts";
import { mermaidThemeVariables } from "../../../src/render/antigravity.ts";
import { BrowserSession } from "../../../src/render/browser.ts";
import { fontFaceCss } from "../../../src/render/fonts.ts";
import { mermaidConfig, openMermaidPage, renderMermaid } from "../../../src/render/mermaid.ts";
import { failures, measureDrawing } from "../../../src/render/mermaid-score.ts";
import { SUBGRAPH_TITLE_MARGIN } from "../../../src/render/mermaid-style.ts";
import { loadSketches } from "./boceto.mts";
import { drawSketch, FIT, FONT_PX, readEntries } from "./dibujo.mts";

const here = dirname(fileURLToPath(import.meta.url));
const SEED = 20261130;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = rng(SEED);

/** Give a rendered SVG a new root id (its styles and gradients are scoped by it). */
function reid(svg: string, id: string): string {
  const old = /<svg\b[^>]*?\sid="([^"]+)"/.exec(svg)?.[1];
  if (!old) return svg;
  const escaped = old.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return svg.replace(new RegExp(`${escaped}(?![0-9])`, "g"), id);
}

interface Drawing {
  candidato: string;
  svg: string;
  escala: number;
  alto: number;
  fallas: string[];
}

const sketches = loadSketches(here);
const entries = readEntries(join(here, "etiquetas-autor.md")).filter((e) => sketches[e.id]);
const session = await BrowserSession.open(findBrowser(process.env.MDRENDER_BROWSER));
const page = await openMermaidPage(session, { font: "manrope", widthPx: FIT.width, smart: true });
const themeVariables = mermaidThemeVariables("antigravity");
const config = mermaidConfig("base", "manrope", FONT_PX, undefined, themeVariables);
const labelShift = (SUBGRAPH_TITLE_MARGIN.top + SUBGRAPH_TITLE_MARGIN.bottom) / 2;

const measured = async (candidato: string, svg: string): Promise<Drawing> => {
  const m = await measureDrawing(page, svg, FIT);
  return {
    candidato,
    svg,
    escala: Math.round(m.scale * 100) / 100,
    alto: Math.round(m.printedHeight),
    fallas: failures(m),
  };
};

const raw: { id: string; title: string; x: Drawing; y: Drawing }[] = [];
const skipped: string[] = [];
for (const e of entries) {
  let sketch: Drawing;
  try {
    const svg = await drawSketch(page, e.source, e.id, config, sketches[e.id]!, labelShift);
    sketch = await measured("boceto", svg);
  } catch (error) {
    skipped.push(`${e.id}: ${(error as Error).message ?? error}`);
    continue;
  }
  const [smart] = await renderMermaid(session, [{ source: e.source, line: 1 } as MermaidBlock], {
    theme: "base",
    themeVariables,
    widthPx: FIT.width,
    fontPx: FONT_PX,
    pageHeightPx: FIT.height,
    layout: "smart",
  });
  if (!smart || !("svg" in smart)) {
    skipped.push(`${e.id}: smart did not draw`);
    continue;
  }
  const engine = "smart" in smart && smart.smart?.used ? smart.smart.engine : "classic";
  const current = await measured(`smart actual (${engine})`, smart.svg);
  raw.push({ id: e.id, title: e.title, x: sketch, y: current });
  console.log(e.id, sketch.escala, current.candidato, current.escala);
}
await page.close();
await session.close();

for (let i = raw.length - 1; i > 0; i--) {
  const j = Math.floor(random() * (i + 1));
  [raw[i], raw[j]] = [raw[j]!, raw[i]!];
}
const pairs = raw.map((p, i) => {
  const id = `r${String(i + 1).padStart(2, "0")}`;
  const [a, b] = random() < 0.5 ? [p.y, p.x] : [p.x, p.y];
  return { id, p, a, b };
});

const round = join(here, "ronda3");
const out = join(round, "pagina");
mkdirSync(out, { recursive: true });
writeFileSync(
  join(out, "pares.json"),
  "[\n" +
    pairs
      .map(({ id, p, a, b }) =>
        JSON.stringify({
          id,
          titulo: p.title,
          a: reid(a.svg, `${id}-a`),
          b: reid(b.svg, `${id}-b`),
        }),
      )
      .join(",\n") +
    "\n]\n",
);
writeFileSync(join(out, "fuentes.css"), fontFaceCss("manrope"));
writeFileSync(
  join(out, "index.html"),
  readFileSync(join(here, "../galeria_ciega/plantilla.html"), "utf8")
    .replace("<title>Galería ciega de diagramas</title>", "<title>Galería ciega, ronda 3</title>")
    .replace("<h1>Galería ciega</h1>", "<h1>Galería ciega, ronda 3</h1>"),
);
const strip = (d: Drawing) => ({ ...d, svg: undefined });
const key = pairs.map(({ id, p, a, b }) => ({
  id,
  diagrama: p.id,
  titulo: p.title,
  A: strip(a),
  B: strip(b),
}));
writeFileSync(join(round, "clave.json"), JSON.stringify(key, null, 2) + "\n");
console.log(`${pairs.length} pares en ronda3/pagina`);
if (skipped.length) console.log("sin par:", skipped.join(" | "));
