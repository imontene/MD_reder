// Checks sketches against their diagrams: every node placed once, no unknown node, and every
// route naming an edge that exists. Prints one line per problem; exits 1 if there is any.
//   npx tsx docs/prototipos/techo/validar.mts [bocetos file] [etiquetas file]
// Default: every bocetos*.json of this folder, against etiquetas-autor.md.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findBrowser } from "../../../src/browser/detect.ts";
import { BrowserSession } from "../../../src/render/browser.ts";
import { mermaidConfig, openMermaidPage } from "../../../src/render/mermaid.ts";
import { measure, wellFormed } from "../../../src/render/mermaid-compose/index.ts";
import { loadSketches, type Sketch } from "./boceto.mts";

const here = dirname(fileURLToPath(import.meta.url));
const sketches: Record<string, Sketch> = process.argv[2]
  ? JSON.parse(readFileSync(process.argv[2], "utf8"))
  : loadSketches(here);
const text = readFileSync(process.argv[3] ?? join(here, "etiquetas-autor.md"), "utf8");
const sources = new Map<string, string>();
for (const m of text
  .replace(/\r\n/g, "\n")
  .matchAll(/^## (d\d+)\..*?\n[\s\S]*?```mermaid\n([\s\S]*?)```/gm))
  sources.set(
    m[1]!,
    m[2]!
      .split("\n")
      .filter((l) => !/^\s*%%\s*@/.test(l))
      .join("\n"),
  );

const session = await BrowserSession.open(findBrowser(process.env.MDRENDER_BROWSER));
const page = await openMermaidPage(session, { font: "manrope", widthPx: 642, smart: true });
const config = mermaidConfig("neutral", "manrope", 14, undefined);
let problems = 0;
const say = (id: string, msg: string) => {
  problems++;
  console.log(`${id}: ${msg}`);
};
for (const [id, sk] of Object.entries(sketches)) {
  const source = sources.get(id);
  if (!source) {
    say(id, "no such diagram");
    continue;
  }
  const g = await measure(page, source, `${id}-v`, config);
  if ("error" in g || !wellFormed(g)) {
    say(id, `could not measure (${"error" in g ? g.error : "bad graph"})`);
    continue;
  }
  const nodes = new Set(g.nodes.map((n) => n.id));
  const groups = new Set(g.clusters.map((c) => c.id));
  const placed = Object.keys(sk.nodos ?? {});
  const missing = [...nodes].filter((n) => !placed.includes(n));
  const unknown = placed.filter((n) => !nodes.has(n));
  if (missing.length) say(id, `nodes not placed: ${missing.join(", ")}`);
  if (unknown.length) say(id, `unknown nodes: ${unknown.join(", ")}`);
  const edges = new Set(g.edges.map((e) => `${e.from}>${e.to}`));
  for (const key of Object.keys(sk.rutas ?? {}))
    if (!edges.has(key)) say(id, `route for a missing edge: ${key}`);
  for (const key of Object.keys(sk.abarca ?? {}))
    if (!nodes.has(key)) say(id, `abarca names an unknown node: ${key}`);
  for (const group of sk.mismo_ancho ?? [])
    for (const n of group) if (!nodes.has(n)) say(id, `mismo_ancho names an unknown node: ${n}`);
  for (const [n, p] of Object.entries(sk.nodos ?? {}))
    if (!Array.isArray(p) || p.length !== 2 || p.some((v) => typeof v !== "number"))
      say(id, `bad position for ${n}: ${JSON.stringify(p)}`);
  void groups;
}
await page.close();
await session.close();
console.log(`${Object.keys(sketches).length} bocetos, ${problems} problemas`);
process.exit(problems ? 1 : 0);
