/**
 * Layout hints written as Mermaid comments, which every other viewer ignores (§4.3 of
 * docs/ESPECIFICACION_MERMAID_LAYOUT.md):
 *
 *   %% @layout: classic | smart
 *   %% @archetype: serpentine | flywheel | hub | bento | layered
 *   %% @sidecar: ID1, ID2
 *   %% @spine: A -> B -> C
 *   %% @boxes: equal | natural
 *   %% @icon-size: 1 | 2        (render/mermaid-icons.ts)
 */

export const ARCHETYPES = ["serpentine", "flywheel", "hub", "bento", "layered"] as const;
export type Archetype = (typeof ARCHETYPES)[number];

export interface Directives {
  layout?: "classic" | "smart";
  archetype?: Archetype;
  sidecars?: string[];
  spine?: string[];
  /** Boxes of one size (the default) or each as its label needs (render/mermaid-equal.ts). */
  boxes?: "equal" | "natural";
  /** Icons in boxes as tall as one line of text, or about two (render/mermaid-icons.ts). */
  iconSize?: 1 | 2;
  /** Hints that were written but could not be read, for --verbose. */
  ignored: string[];
}

const LINE = /^\s*%%\s*@([a-z]+(?:-[a-z]+)*)\s*:\s*(.*?)\s*$/i;

export function parseDirectives(source: string): Directives {
  const out: Directives = { ignored: [] };
  for (const line of source.split(/\r?\n/)) {
    const match = LINE.exec(line);
    if (!match) continue;
    const key = match[1]!.toLowerCase();
    const value = match[2]!;
    const word = value.toLowerCase();
    if (key === "layout" && (word === "classic" || word === "smart")) out.layout = word;
    else if (key === "archetype" && (ARCHETYPES as readonly string[]).includes(word))
      out.archetype = word as Archetype;
    else if (key === "boxes" && (word === "equal" || word === "natural")) out.boxes = word;
    else if (key === "icon-size" && (word === "1" || word === "2"))
      out.iconSize = Number(word) as 1 | 2;
    else if (key === "sidecar" && value) out.sidecars = splitList(value, /\s*,\s*/);
    else if (key === "spine" && value) out.spine = splitList(value, /\s*-+>\s*/);
    else out.ignored.push(line.trim());
  }
  return out;
}

const splitList = (value: string, separator: RegExp) =>
  value
    .split(separator)
    .map((s) => s.trim())
    .filter(Boolean);
