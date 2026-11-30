// What the review page (dibujar.mts) and the third blind gallery (galeria.mts) share: reading
// the author's diagrams and descriptions, and drawing a sketch with Mermaid.
import { readFileSync } from "node:fs";
import type { Page } from "puppeteer-core";
import { finishDiagram } from "../../../src/render/mermaid-style.ts";
import { measure, place, wellFormed } from "../../../src/render/mermaid-compose/index.ts";
import { planSketch, type Sketch } from "./boceto.mts";

/** A4 with 20 mm margins and the document text size, as the galleries. */
export const FIT = { width: 642, height: Math.round(((297 - 40 - 6) * 96) / 25.4) };
export const FONT_PX = 14;
const STRUCTURE = /^\s*%%\s*@(archetype|spine|sidecar|nota)\s*:/i;

export interface Entry {
  id: string;
  title: string;
  note: string;
  source: string;
}

/** The author's diagrams: id, title, description (@nota) and source without the labels. */
export function readEntries(file: string): Entry[] {
  const text = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const out: Entry[] = [];
  for (const m of text.matchAll(/^## (d\d+)\. (.*?)\n[\s\S]*?```mermaid\n([\s\S]*?)```/gm)) {
    const [, id, title, body] = m as unknown as [string, string, string, string];
    const lines = body.split("\n");
    const note = lines
      .filter((l) => /@nota:/.test(l))
      .map((l) => l.split("@nota:")[1]!.trim())
      .join(" ");
    out.push({ id, title, note, source: lines.filter((l) => !STRUCTURE.test(l)).join("\n") });
  }
  return out;
}

/**
 * Draw a sketch. Mermaid may draw a box it is given a width for larger than asked (it pads a
 * long label on top of the width): plan again with the sizes it drew, asking that much less,
 * until they settle (five passes at most). Returns the finished SVG.
 */
export async function drawSketch(
  page: Page,
  source: string,
  id: string,
  config: Record<string, unknown>,
  sketch: Sketch,
  labelShift: number,
): Promise<string> {
  const g = await measure(page, source, `${id}-m`, config);
  if ("error" in g || !wellFormed(g)) throw new Error("error" in g ? g.error : "bad graph");
  let sized = g;
  let plan = planSketch(sized, sketch, labelShift);
  let drawn = await place(page, source, `${id}-b0`, config, plan);
  const bias: Record<string, number> = {};
  for (let pass = 1; pass < 5 && !("error" in drawn); pass++) {
    const placed = drawn.placed.nodes;
    const changed = sized.nodes.some(
      (n) =>
        Math.abs((placed[n.id]?.width ?? n.width) - n.width) > 0.5 ||
        Math.abs((placed[n.id]?.height ?? n.height) - n.height) > 0.5,
    );
    if (!changed) break;
    for (const [nid, asked] of Object.entries(plan.sizes ?? {}))
      bias[nid] = (placed[nid]?.width ?? asked.width) - asked.width;
    sized = { ...sized, nodes: sized.nodes.map((n) => ({ ...n, ...(placed[n.id] ?? {}) })) };
    plan = planSketch(sized, sketch, labelShift, true, bias);
    drawn = await place(page, source, `${id}-b${pass}`, config, plan);
  }
  if ("error" in drawn) throw new Error(drawn.error);
  return finishDiagram(drawn.svg);
}
