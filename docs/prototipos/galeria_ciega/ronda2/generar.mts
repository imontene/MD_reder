// Second round of the blind gallery (§5.4 of docs/ESPECIFICACION_MERMAID_LAYOUT.md), with the
// real engines of steps 7.5 and 7.6. The drawings are the ones renderMermaid weighs in the smart
// layout (onContenders), on A4 with the antigravity theme:
//   npx tsx docs/prototipos/galeria_ciega/ronda2/generar.mts
// Pairs, for each flowchart:
// - classic against the smart engine's drawing;
// - classic turned against the smart drawing, when the turned one beats classic;
// - for an archetype with its own engine (ring, serpentine, hub), its drawing against the
//   general layered engine's (ELK), asked for with `%% @archetype: layered`.
// (classic against classic turned was voted in the first round; those drawings did not change.)
// Writes pagina/ (index.html, pares.json, fuentes.css: what is published) and clave.json (which
// drawing is A and which is B, with its measures; kept out of the page so it stays blind).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findBrowser } from "../../../../src/browser/detect.ts";
import type { MermaidBlock } from "../../../../src/markdown/env.ts";
import { mermaidThemeVariables } from "../../../../src/render/antigravity.ts";
import { BrowserSession } from "../../../../src/render/browser.ts";
import { fontFaceCss } from "../../../../src/render/fonts.ts";
import { renderMermaid, type Contender } from "../../../../src/render/mermaid.ts";
import { flowchartHeader } from "../../../../src/render/mermaid-fit.ts";

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, "../../../..");
/** A4 with 20 mm margins: text column and usable height (as poc.mts and medidas.mts). */
const FIT = { width: 642, height: Math.round(((297 - 40 - 6) * 96) / 25.4) };
const FONT_PX = 14;
const SEED = 20261128;
const SOURCES = [
  "docs/prototipos/mermaid_layout/casos-reales.md",
  "tests/fixtures/mermaid-autofit.md",
  "tests/fixtures/mermaid.md",
  "examples/ejemplo.md",
  "examples/articulo-academico.md",
  "docs/IDEACION_DIAGRAMACION_MERMAID.md",
];
/** Below this print scale a drawing is plainly worse: not worth a vote (as in round 1). */
const MIN_SCALE = 0.5;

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
const shuffle = <T,>(items: T[]) => {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j]!, items[i]!];
  }
  return items;
};

/** Flowcharts of a Markdown file, each with the heading above it as its title. */
function flowcharts(file: string): { title: string; source: string }[] {
  const text = readFileSync(join(repo, file), "utf8").replace(/\r\n/g, "\n");
  const out: { title: string; source: string }[] = [];
  let heading = "";
  let n = 0;
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const h = /^#{1,4}\s+(.+)/.exec(lines[i]!);
    if (h) heading = h[1]!.trim();
    if (!/^```mermaid\s*$/.test(lines[i]!)) continue;
    const body: string[] = [];
    for (i++; i < lines.length && !/^```\s*$/.test(lines[i]!); i++) body.push(lines[i]!);
    const source = body.join("\n") + "\n";
    if (!flowchartHeader(source)) continue;
    n++;
    out.push({ title: `${basename(file, ".md")} · ${heading || `diagrama ${n}`}`, source });
  }
  return out;
}

const session = await BrowserSession.open(findBrowser(process.env.MDRENDER_BROWSER));
const render = async (source: string) => {
  let contenders: Contender[] = [];
  await renderMermaid(session, [{ source, line: 1 } as MermaidBlock], {
    theme: "base",
    themeVariables: mermaidThemeVariables("antigravity"),
    widthPx: FIT.width,
    fontPx: FONT_PX,
    pageHeightPx: FIT.height,
    layout: "smart",
    onContenders: (_, c) => (contenders = c),
  });
  return contenders;
};

interface Raw {
  title: string;
  type: string;
  x: Contender;
  y: Contender;
}
const raw: Raw[] = [];
// Bento is left out: the layered engine does not draw subgraphs, so bento draws both.
const ARCHETYPE = /^(flywheel|serpentine|hub)/;
for (const file of SOURCES) {
  for (const { title, source } of flowcharts(file)) {
    const contenders = await render(source);
    const classic = contenders[0];
    if (!classic) continue; // configured by the author, or `%% @layout: classic`
    const turned = contenders.find((c) => c.label.startsWith("classic turned"));
    const smart = contenders.find((c) => !c.label.startsWith("classic"));
    console.log(title, "|", contenders.map((c) => c.label).join(" | "));
    if (!smart || smart.measures.scale < MIN_SCALE) continue;
    raw.push({ title, type: "classic-smart", x: classic, y: smart });
    if (turned && turned.measures.scale >= MIN_SCALE && turned !== classic) {
      // Only when the turned drawing would beat classic: then it is what smart competes with.
      const saving = 0.05 * FIT.height;
      if (turned.measures.printedHeight < classic.measures.printedHeight - saving)
        raw.push({ title, type: "girado-smart", x: turned, y: smart });
    }
    if (ARCHETYPE.test(smart.label) && !/ for (a|the) /.test(smart.label)) {
      const header = flowchartHeader(source)!;
      const lines = source.split("\n");
      lines.splice(header.line + 1, 0, "%% @archetype: layered");
      const alt = (await render(lines.join("\n"))).find((c) => !c.label.startsWith("classic"));
      if (alt && alt.measures.scale >= MIN_SCALE && alt.svg !== smart.svg)
        raw.push({ title, type: "smart-alternativa", x: smart, y: alt });
    }
  }
}
await session.close();

/** Give a rendered SVG a new root id (its styles and gradients are scoped by it). */
function reid(svg: string, id: string): string {
  const old = /<svg\b[^>]*?\sid="([^"]+)"/.exec(svg)?.[1];
  if (!old) return svg;
  const escaped = old.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return svg.replace(new RegExp(`${escaped}(?![0-9])`, "g"), id);
}

const pairs = shuffle(raw).map((p, i) => {
  const id = `q${String(i + 1).padStart(2, "0")}`;
  const [a, b] = random() < 0.5 ? [p.y, p.x] : [p.x, p.y];
  return { id, p, a, b };
});

const out = join(here, "pagina");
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
  readFileSync(join(here, "../plantilla.html"), "utf8")
    .replace("<title>Galería ciega de diagramas</title>", "<title>Galería ciega, ronda 2</title>")
    .replace("<h1>Galería ciega</h1>", "<h1>Galería ciega, ronda 2</h1>"),
);
const strip = (c: Contender) => ({
  candidato: c.label,
  escala: Math.round(c.measures.scale * 100) / 100,
  alto: c.measures.printedHeight,
  medidas: c.measures,
});
const key = pairs.map(({ id, p, a, b }) => ({
  id,
  diagrama: p.title,
  tipo: p.type,
  A: strip(a),
  B: strip(b),
}));
writeFileSync(join(here, "clave.json"), JSON.stringify(key, null, 2) + "\n");
const byType = key.reduce<Record<string, number>>(
  (n, k) => ({ ...n, [k.tipo]: (n[k.tipo] ?? 0) + 1 }),
  {},
);
console.log(`${pairs.length} pares`, byType);
