// Fifth round of the blind gallery: path A (reglas.mts), repaired by the B2 search where it does
// not fit, against the drawing the smart layout chooses today, for each diagram of the last run
// of evaluar.mts. Pairs whose two drawings are the same are left out.
//   npx tsx docs/prototipos/reglas/galeria.mts
// Writes salida/ronda5/pagina/ (index.html, pares.json, fuentes.css: what is published) and
// salida/ronda5/clave.json (which drawing is A and which is B, with its measures). Both stay out
// of the repository: they carry the author's diagrams.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fontFaceCss } from "../../../src/render/fonts.ts";

const here = dirname(fileURLToPath(import.meta.url));
const SEED = 20261202;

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

const out = join(here, "salida");
const drawings = JSON.parse(readFileSync(join(out, "dibujos.json"), "utf8")) as Record<
  string,
  { actual: string; a: string; titulo: string }
>;
const results = new Map(
  readFileSync(join(out, "resultados.tsv"), "utf8")
    .trim()
    .split("\n")
    .slice(1)
    .map((l) => l.split("\t"))
    .map((c) => [c[0]!, c]),
);
const strip = (svg: string) => svg.replace(/\sid="[^"]*"/g, "");
const raw = Object.entries(drawings).filter(([, d]) => strip(d.actual) !== strip(d.a));
for (let i = raw.length - 1; i > 0; i--) {
  const j = Math.floor(random() * (i + 1));
  [raw[i], raw[j]] = [raw[j]!, raw[i]!];
}
const pairs = raw.map(([diagram, d], i) => {
  const id = `t${String(i + 1).padStart(2, "0")}`;
  const bFirst = random() < 0.5;
  return { id, diagram, d, bFirst };
});

const page = join(out, "ronda5", "pagina");
mkdirSync(page, { recursive: true });
writeFileSync(
  join(page, "pares.json"),
  "[\n" +
    pairs
      .map(({ id, d, bFirst }) =>
        JSON.stringify({
          id,
          titulo: d.titulo,
          a: reid(bFirst ? d.a : d.actual, `${id}-a`),
          b: reid(bFirst ? d.actual : d.a, `${id}-b`),
        }),
      )
      .join(",\n") +
    "\n]\n",
);
writeFileSync(join(page, "fuentes.css"), fontFaceCss("manrope"));
writeFileSync(
  join(page, "index.html"),
  readFileSync(join(here, "../galeria_ciega/plantilla.html"), "utf8")
    .replace("<title>Galería ciega de diagramas</title>", "<title>Galería ciega, ronda 5</title>")
    .replace("<h1>Galería ciega</h1>", "<h1>Galería ciega, ronda 5</h1>"),
);
const columns = [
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
];
const key = pairs.map(({ id, diagram, bFirst }) => {
  const r = results.get(diagram) ?? [];
  const info = Object.fromEntries(columns.map((c, i) => [c, r[i]]));
  const current = { candidato: `actual (${info.actual})`, escala: Number(info["escala actual"]) };
  const a = {
    candidato: "A",
    escala: Number(info["escala A"]),
    fallas: info["fallas A"],
    patron: info["patrón"],
    reparacion: info["reparación"],
    parecido: Number(info["parecido A+B"]),
  };
  return {
    id,
    diagrama: diagram,
    criterio: info.criterio,
    A: bFirst ? a : current,
    B: bFirst ? current : a,
  };
});
writeFileSync(join(out, "ronda5", "clave.json"), JSON.stringify(key, null, 2) + "\n");
console.log(`${pairs.length} pares en salida/ronda5/pagina`);
