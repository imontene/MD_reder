// Measures every drawing voted in the three rounds of the blind gallery again, exactly as voted
// (the pagina/pares.json of each round), with the criterion's own in-page measures
// (src/render/mermaid-score.ts), which now include the form measures (§5.6 of
// docs/ESPECIFICACION_MERMAID_LAYOUT.md):
// - rounds 1 and 2: writes medidas-forma.json next to this file;
// - rounds 3 to 5 (the author's real diagrams, kept out of the repository): write
//   docs/prototipos/techo/ronda3/medidas.json,
//   docs/prototipos/optimizador/salida/ronda4/medidas.json and
//   docs/prototipos/reglas/salida/ronda5/medidas.json, when they are on this machine.
//   npx tsx docs/prototipos/galeria_ciega/forma.mts
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findBrowser } from "../../../src/browser/detect.ts";
import { BrowserSession } from "../../../src/render/browser.ts";
import { openMermaidPage } from "../../../src/render/mermaid.ts";
import { measureDrawing, type Measures } from "../../../src/render/mermaid-score.ts";

const here = dirname(fileURLToPath(import.meta.url));
/** A4 with 20 mm margins: text column and usable height (as the galleries). */
const FIT = { width: 642, height: Math.round(((297 - 40 - 6) * 96) / 25.4) };

const ROUNDS = [
  {
    pages: [join(here, "pagina"), join(here, "ronda2/pagina")],
    out: join(here, "medidas-forma.json"),
  },
  {
    pages: [join(here, "../techo/ronda3/pagina")],
    out: join(here, "../techo/ronda3/medidas.json"),
  },
  {
    pages: [join(here, "../optimizador/salida/ronda4/pagina")],
    out: join(here, "../optimizador/salida/ronda4/medidas.json"),
  },
  {
    pages: [join(here, "../reglas/salida/ronda5/pagina")],
    out: join(here, "../reglas/salida/ronda5/medidas.json"),
  },
];

const session = await BrowserSession.open(findBrowser(process.env.MDRENDER_BROWSER));
const page = await openMermaidPage(session, { font: "manrope", widthPx: FIT.width, smart: true });
for (const { pages, out } of ROUNDS) {
  const found = pages.filter((p) => existsSync(join(p, "pares.json")));
  if (!found.length) continue;
  const all: Record<string, { A: Measures; B: Measures }> = {};
  for (const dir of found) {
    const pairs = JSON.parse(readFileSync(join(dir, "pares.json"), "utf8")) as {
      id: string;
      a: string;
      b: string;
    }[];
    for (const p of pairs)
      all[p.id] = {
        A: await measureDrawing(page, p.a, FIT),
        B: await measureDrawing(page, p.b, FIT),
      };
  }
  writeFileSync(out, JSON.stringify(all, null, 2) + "\n");
  console.log(`${Object.keys(all).length} pares en ${out}`);
}
await page.close();
await session.close();
