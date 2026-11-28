/**
 * Layout hints written as Mermaid comments, which every other viewer ignores (§4.3 of
 * docs/ESPECIFICACION_MERMAID_LAYOUT.md):
 *
 *   %% @layout: classic | smart
 *   %% @archetype: serpentine | flywheel | hub | bento | layered
 *   %% @sidecar: ID1, ID2
 *   %% @spine: A -> B -> C
 */

export const ARCHETYPES = ["serpentine", "flywheel", "hub", "bento", "layered"] as const;
export type Archetype = (typeof ARCHETYPES)[number];

export interface Directives {
  layout?: "classic" | "smart";
  archetype?: Archetype;
  sidecars?: string[];
  spine?: string[];
  /** Hints that were written but could not be read, for --verbose. */
  ignored: string[];
}

const LINE = /^\s*%%\s*@([a-z]+)\s*:\s*(.*?)\s*$/i;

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
