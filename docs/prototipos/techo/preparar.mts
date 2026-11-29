// Ceiling experiment of path A (docs/IDEACION_IA_ESTRUCTURA_Y_OPTIMIZADOR.md, §2.6), step 1:
// for every flowchart of the author's Markdown files, write what the analyzer infers today as
// directives, for the author to correct.
//   npx tsx docs/prototipos/techo/preparar.mts [folder or .md files…]
// Default input: docs/prototipos/techo/diagramas/*.md. Writes, next to this file:
// - etiquetas.md: each diagram with the analyzer's proposal (%% @archetype, @spine, @sidecar)
//   and a free %% @nota line, for the author to correct;
// - analizador.json: the analyzer's proposal, kept apart to measure it against the labels.
// Directives already in a diagram (@archetype, @spine, @sidecar) are left out of the proposal
// and of the analysis: the point is what the analyzer infers on its own.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { findBrowser } from "../../../src/browser/detect.ts";
import { renderMarkdown } from "../../../src/markdown/index.ts";
import { mermaidThemeVariables } from "../../../src/render/antigravity.ts";
import { BrowserSession } from "../../../src/render/browser.ts";
import { mermaidConfig, openMermaidPage } from "../../../src/render/mermaid.ts";
import {
  analyze,
  measure,
  unsupported,
  wellFormed,
} from "../../../src/render/mermaid-compose/index.ts";
import { flowchartHeader } from "../../../src/render/mermaid-fit.ts";

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, "../../..");
/** A4 with 20 mm margins and the document text size, as the galleries. */
const FIT = { width: 642, height: Math.round(((297 - 40 - 6) * 96) / 25.4) };
const FONT_PX = 14;
/** The directives the experiment is about; any other one (e.g. @layout) is kept as written. */
const STRUCTURE = /^\s*%%\s*@(archetype|spine|sidecar|nota)\s*:/i;

const args = process.argv.slice(2);
const inputs = (args.length ? args : [join(here, "diagramas")]).flatMap((p) => {
  const path = resolve(p);
  if (!existsSync(path)) throw new Error(`no such file or folder: ${p}`);
  return statSync(path).isDirectory()
    ? readdirSync(path)
        .filter((f) => f.endsWith(".md"))
        .sort()
        .map((f) => join(path, f))
    : [path];
});

interface Diagram {
  id: string;
  origen: string;
  linea: number;
  titulo: string;
  source: string;
}
const diagrams: Diagram[] = [];
for (const file of inputs) {
  const text = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const lines = text.split("\n");
  for (const block of renderMarkdown(text).mermaid) {
    if (!flowchartHeader(block.source)) continue;
    // A caption right after the block ("**Figura 12.** Title") names the diagram; else the
    // nearest heading above the fence.
    const fence = (block.line ?? 1) - 1;
    let close = fence + 1;
    while (close < lines.length && !/^\s*```\s*$/.test(lines[close]!)) close++;
    const caption = lines
      .slice(close + 1, close + 4)
      .map((l) => /^\*\*(?:Figura|Figure|Fig\.)\s*([\d.]+)\.?\*\*\s*(.+)/i.exec(l.trim()))
      .find(Boolean);
    const heading = lines
      .slice(0, fence)
      .reverse()
      .find((l) => /^#{1,6}\s/.test(l));
    const titulo = caption
      ? `Figura ${caption[1]!.replace(/\.$/, "")}. ${caption[2]!.trim()}`
      : (heading?.replace(/^#+\s*/, "").trim() ?? basename(file, ".md"));
    const source = block.source
      .split("\n")
      .filter((l) => !STRUCTURE.test(l))
      .join("\n");
    diagrams.push({
      id: `d${String(diagrams.length + 1).padStart(2, "0")}`,
      origen: relative(repo, file),
      linea: block.line ?? 1,
      titulo,
      source,
    });
  }
}
if (!diagrams.length) throw new Error("no flowcharts found");

const session = await BrowserSession.open(findBrowser(process.env.MDRENDER_BROWSER));
const page = await openMermaidPage(session, { font: "manrope", widthPx: FIT.width, smart: true });
const config = mermaidConfig(
  "base",
  "manrope",
  FONT_PX,
  undefined,
  mermaidThemeVariables("antigravity"),
);

const proposals: Record<string, unknown>[] = [];
const out: string[] = [
  "# Etiquetas del experimento del techo",
  "",
  "Corrige en cada diagrama las tres directivas con la estructura correcta:",
  "",
  "- `%% @archetype:` serpentine, flywheel, hub, bento o layered;",
  "- `%% @spine:` la cadena principal, de la entrada a la salida (`A -> B -> C`);",
  "- `%% @sidecar:` los nodos transversales (`DB, LOG`), o `ninguno`.",
  "",
  "En `%% @nota:` anota lo que querrías decir y hoy no se puede (grupos, orden de las ramas, qué",
  "es lo importante…). No cambies el resto del diagrama.",
  "",
];
for (const d of diagrams) {
  const measured = await measure(page, d.source, `${d.id}-measure`, config);
  let proposal:
    | { archetype: string; reason: string; spine: string[]; sidecars: string[] }
    | {
        error: string;
      };
  if ("error" in measured) proposal = { error: measured.error };
  else if (!wellFormed(measured)) proposal = { error: "unexpected data from Mermaid" };
  else if (unsupported(measured)) proposal = { error: unsupported(measured)! };
  else {
    const a = analyze(measured);
    proposal = { archetype: a.archetype, reason: a.reason, spine: a.spine, sidecars: a.sidecars };
  }
  proposals.push({ id: d.id, origen: d.origen, linea: d.linea, titulo: d.titulo, ...proposal });

  const lines = d.source.replace(/\n+$/, "").split("\n");
  const header = flowchartHeader(d.source)!.line;
  const directives =
    "error" in proposal
      ? [`%% @nota: el modo smart no lo dibuja (${proposal.error})`]
      : [
          `%% @archetype: ${proposal.archetype}`,
          `%% @spine: ${proposal.spine.join(" -> ")}`,
          `%% @sidecar: ${proposal.sidecars.length ? proposal.sidecars.join(", ") : "ninguno"}`,
          "%% @nota:",
        ];
  lines.splice(header + 1, 0, ...directives);
  out.push(`## ${d.id}. ${d.titulo}`, "", `Origen: \`${d.origen}\`, línea ${d.linea}.`, "");
  out.push("```mermaid", ...lines, "```", "");
}
await page.close();
await session.close();

writeFileSync(join(here, "etiquetas.md"), out.join("\n"));
writeFileSync(join(here, "analizador.json"), JSON.stringify(proposals, null, 2) + "\n");
const byArchetype = proposals.reduce<Record<string, number>>((n, p) => {
  const k = String(p.archetype ?? "sin dibujo");
  return { ...n, [k]: (n[k] ?? 0) + 1 };
}, {});
console.log(`${diagrams.length} diagramas de ${inputs.length} archivos`, byArchetype);
