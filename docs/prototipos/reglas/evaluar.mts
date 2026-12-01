// Evaluates the extended rules of path A (reglas.mts) on the author's corpus:
// - how close each proposed sketch is to the author's own sketch (../techo/bocetos*.json): for
//   every pair of nodes, whether one is above, level with or below the other, and left of, in
//   line with or right of it, as in the author's sketch; the same for the drawing the smart
//   layout chooses today, read as a sketch;
// - the drawing of the proposal against today's drawing, by the criterion.
//   npx tsx docs/prototipos/reglas/evaluar.mts [ids…]
// Writes salida/ (kept out of the repository): resultados.tsv and dibujos.json.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findBrowser } from "../../../src/browser/detect.ts";
import type { MermaidBlock } from "../../../src/markdown/env.ts";
import { mermaidThemeVariables } from "../../../src/render/antigravity.ts";
import { BrowserSession } from "../../../src/render/browser.ts";
import { measure, wellFormed } from "../../../src/render/mermaid-compose/index.ts";
import { mermaidConfig, openMermaidPage, renderMermaid } from "../../../src/render/mermaid.ts";
import { compare, failures, measureDrawing, MIN_SCALE } from "../../../src/render/mermaid-score.ts";
import { FITS_AS_WRITTEN } from "../../../src/render/mermaid-compose/index.ts";
import { SUBGRAPH_TITLE_MARGIN } from "../../../src/render/mermaid-style.ts";
import { loadSketches, type Side, type Sketch } from "../techo/boceto.mts";
import { drawSketch, FIT, FONT_PX, readEntries } from "../techo/dibujo.mts";
import {
  optimize,
  realize,
  scorePlan,
  sketchOf,
  withEqualSizes,
  type Placed,
  type PlanScore,
} from "../optimizador/optimizador.mts";
import type { MeasuredGraph } from "../../../src/render/mermaid-compose/types.ts";
import { proposeSketch } from "./reglas.mts";

const here = dirname(fileURLToPath(import.meta.url));
const techo = join(here, "../techo");
const only = new Set(process.argv.slice(2));

/** Share of node pairs placed as in the author's sketch (half for the rows, half the columns). */
export function agreement(mine: Sketch, author: Sketch): number {
  const ids = Object.keys(author.nodos).filter((id) => mine.nodos[id]);
  const rel = (d: number) => (Math.abs(d) < 0.25 ? 0 : Math.sign(d));
  let sum = 0;
  let n = 0;
  for (const [i, a] of ids.entries())
    for (const b of ids.slice(i + 1)) {
      const [p, q] = [mine.nodos[a]!, mine.nodos[b]!];
      const [s, t] = [author.nodos[a]!, author.nodos[b]!];
      sum +=
        (rel(p[0] - q[0]) === rel(s[0] - t[0]) ? 0.5 : 0) +
        (rel(p[1] - q[1]) === rel(s[1] - t[1]) ? 0.5 : 0);
      n++;
    }
  return n ? sum / n : 1;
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
      const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
      out.push({ id: m[1], x: t.a * cx + t.c * cy + t.e, y: t.b * cx + t.d * cy + t.f, w: b.width, h: b.height });
    }
    return out;
  } finally {
    host.remove();
  }
}`;

/** The same sketch on the other axis: rows become columns, and the sides of routes turn. */
function transpose(s: Sketch): Sketch {
  const turn: Record<Side, Side> = {
    arriba: "izquierda",
    izquierda: "arriba",
    abajo: "derecha",
    derecha: "abajo",
  };
  return {
    ...s,
    nodos: Object.fromEntries(Object.entries(s.nodos).map(([id, [r, c]]) => [id, [c, r]])),
    ...(s.rutas && {
      rutas: Object.fromEntries(
        Object.entries(s.rutas).map(([k, r]) => [
          k,
          {
            ...r,
            ...(r.sale && { sale: turn[r.sale] }),
            ...(r.entra && { entra: turn[r.entra] }),
            ...(r.por && { por: turn[r.por] }),
          },
        ]),
      ),
    }),
  };
}

const sketches = loadSketches(techo);
const entries = readEntries(join(techo, "etiquetas-autor.md")).filter(
  (e) => !only.size || only.has(e.id),
);
const session = await BrowserSession.open(findBrowser(process.env.MDRENDER_BROWSER));
const page = await openMermaidPage(session, { font: "manrope", widthPx: FIT.width, smart: true });
await page.evaluate(`globalThis.mdrReadNodes = ${READ_NODES};`);
const themeVariables = mermaidThemeVariables("antigravity");
const labelShift = (SUBGRAPH_TITLE_MARGIN.top + SUBGRAPH_TITLE_MARGIN.bottom) / 2;

const rows = [
  [
    "id",
    "patrón",
    "actual",
    "parecido actual",
    "parecido A",
    "parecido A+B",
    "parecido A+B en cualquier eje",
    "escala actual",
    "escala A",
    "fallas A",
    "criterio",
    "ms A",
    "reparación",
  ].join("\t"),
];
const drawings: Record<string, { actual: string; a: string; titulo: string }> = {};
for (const e of entries) {
  try {
    let contenders: { label: string; svg: string }[] = [];
    const [current] = await renderMermaid(
      session,
      [{ source: e.source, line: 1 } as MermaidBlock],
      {
        theme: "base",
        themeVariables,
        widthPx: FIT.width,
        fontPx: FONT_PX,
        pageHeightPx: FIT.height,
        layout: "smart",
        onContenders: (_, c) => (contenders = c),
      },
    );
    if (!current || !("svg" in current)) throw new Error("no current drawing");
    const label = contenders.find((c) => c.svg === current.svg)?.label ?? "classic";
    const t = Date.now();
    // The proposal as it is when it fits as written (FITS_AS_WRITTEN, as smart decides for its
    // serpentine and hub): for each wrapping width, the plan that prints largest. When none fits,
    // the local search of path B (../optimizador) repairs it, on the written axis first and on
    // the other axis only if the written one still does not fit.
    type Choice = {
      g: MeasuredGraph;
      proposed: Sketch;
      sketch: Sketch;
      pattern: string;
      wrap?: number;
      value: number;
      scale: number;
      turned: boolean;
      steps: number;
    };
    const clean = (sc: PlanScore) => !sc.overlaps && !sc.through && sc.scale >= MIN_SCALE;
    const fits = (sc: PlanScore) => clean(sc) && sc.scale >= FITS_AS_WRITTEN;
    const asIs: Choice[] = [];
    const repaired: Choice[] = [];
    for (const wrap of [undefined, 300]) {
      const cfg = mermaidConfig("base", "manrope", FONT_PX, wrap, themeVariables);
      const g = await measure(page, e.source, `${e.id}-g${wrap ?? 0}`, cfg);
      if ("error" in g || !wellFormed(g)) continue;
      const { sketch: proposed, pattern } = proposeSketch(g);
      const plan = realize(g, proposed, labelShift);
      const sc = plan && scorePlan(g, plan, FIT);
      const base = { g, proposed, pattern, wrap };
      if (sc && fits(sc))
        asIs.push({
          ...base,
          sketch: proposed,
          value: sc.value,
          scale: sc.scale,
          turned: false,
          steps: 0,
        });
      for (const turned of [false, true]) {
        const found = optimize(g, turned ? transpose(proposed) : proposed, FIT, labelShift, 600);
        if (found)
          repaired.push({
            ...base,
            sketch: found.sketch,
            value: found.score.value,
            scale: found.score.scale,
            turned,
            steps: found.steps,
            ...(fits(found.score) ? {} : { value: found.score.value - 100 }),
          });
      }
    }
    const top = (cs: Choice[]) =>
      cs.reduce<Choice | undefined>((b, c) => (!b || c.value > b.value + 1e-6 ? c : b), undefined);
    const best =
      top(asIs) ?? top(repaired.filter((c) => !c.turned && c.value > -50)) ?? top(repaired);
    if (!best) throw new Error("could not plan");
    const { g, sketch, pattern } = best;
    const cfg = mermaidConfig("base", "manrope", FONT_PX, best.wrap, themeVariables);
    const svg = await drawSketch(
      page,
      e.source,
      `${e.id}-a`,
      cfg,
      withEqualSizes(g, sketch),
      labelShift,
    );
    const ms = Date.now() - t;
    const placed = (await page.evaluate(
      (s: string) =>
        (globalThis as unknown as { mdrReadNodes(s: string): Placed[] }).mdrReadNodes(s),
      current.svg,
    )) as Placed[];
    const author = sketches[e.id];
    const [mc, ma] = [
      await measureDrawing(page, current.svg, FIT),
      await measureDrawing(page, svg, FIT),
    ];
    const verdict = compare(mc, ma, FIT.height);
    drawings[e.id] = { actual: current.svg, a: svg, titulo: e.title };
    rows.push(
      [
        e.id,
        pattern,
        label,
        author ? agreement(sketchOf(placed), author).toFixed(2) : "",
        author ? agreement(best.proposed, author).toFixed(2) : "",
        author ? agreement(sketch, author).toFixed(2) : "",
        author
          ? Math.max(agreement(sketch, author), agreement(transpose(sketch), author)).toFixed(2)
          : "",
        mc.scale.toFixed(2),
        ma.scale.toFixed(2),
        failures(ma).join("; ") || "ok",
        verdict.challenger ? `A: ${verdict.why}` : `actual: ${verdict.why}`,
        ms,
        `${best.turned ? "girado, " : ""}${best.steps} pasos`,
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
