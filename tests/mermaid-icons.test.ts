/**
 * Icons before the text of a flowchart box (render/mermaid-icons.ts): `collection:name` of
 * Lucide, which ships with mdrender, or of a collection in `iconos/` next to the document.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BrowserPool, renderDocument } from "../src/convert.js";
import {
  iconCollections,
  withIcons,
  withStroke,
  type IconCollection,
} from "../src/render/mermaid-icons.js";
import { browserRequired, tempDir, testBrowser } from "./helpers.js";

/** A collection of one's own: two icons, one alias, a 24 × 24 grid. */
const OWN: IconCollection = {
  prefix: "mio",
  width: 24,
  height: 24,
  icons: {
    peon: { body: '<circle cx="12" cy="8" r="4" fill="currentColor"/>' },
    ancho: { body: '<rect width="48" height="24"/>', width: 48 },
  },
  aliases: { pawn: { parent: "peon" } },
};

describe("withIcons", () => {
  const { collections } = iconCollections();
  const own = new Map([...collections, ["mio", OWN]]);

  it("ships Lucide, imma-chess and imma-ia, all in the text's colour", () => {
    expect([...collections.keys()]).toEqual(["lucide", "imma-chess", "imma-ia"]);
    expect(collections.get("lucide")?.icons.database?.body).toContain("currentColor");
    expect(Object.keys(collections.get("imma-chess")!.icons)).toHaveLength(12);
    expect(Object.keys(collections.get("imma-ia")!.icons)).toHaveLength(36);
    for (const prefix of ["imma-chess", "imma-ia"]) {
      const c = collections.get(prefix)!;
      expect(c.width).toBe(24);
      for (const icon of Object.values(c.icons)) expect(icon.body).toContain("currentColor");
    }
    expect(withIcons(['A["imma-chess:rey-negro Jaque"]'], collections).sources[0]).toBe(
      'A["fak:fa-imma-chess--rey-negro--2 Jaque"]',
    );
  });

  it("rewrites a known icon for Mermaid and packs only the icons used", () => {
    const { sources, pack } = withIcons(
      ['flowchart LR\n  A["lucide:database Datos"] --> B["mio:pawn Jugada"]'],
      own,
      { size: 1 },
    );
    expect(sources[0]).toContain('A["fak:fa-lucide--database Datos"]');
    expect(sources[0]).toContain('B["fak:fa-mio--pawn Jugada"]');
    expect(Object.keys(pack!.icons).sort()).toEqual(["lucide--database", "mio--pawn"]);
    // An alias takes its parent's drawing; each icon keeps its own size.
    expect(pack!.icons["mio--pawn"]).toMatchObject({ body: OWN.icons.peon!.body, width: 24 });
    expect(withIcons(['A["mio:ancho X"]'], own, { size: 1 }).pack!.icons["mio--ancho"]?.width).toBe(
      48,
    );
  });

  it("draws them about two lines tall by default, or one line where the diagram asks", () => {
    const big = withIcons(['A["mio:peon Jugada"]'], own);
    expect(big.sources[0]).toBe('A["fak:fa-mio--peon--2 Jugada"]');
    expect(big.pack!.icons["mio--peon--2"]!.body).toBe(
      `<g class="mdr-icon-2">${OWN.icons.peon!.body}</g>`,
    );
    const small = withIcons(['%% @icon-size: 1\nA["mio:peon Jugada"]'], own);
    expect(small.sources[0]).toContain('A["fak:fa-mio--peon Jugada"]');
    expect(small.pack!.icons["mio--peon"]!.body).toBe(OWN.icons.peon!.body);
    // The directive wins over the document's size, either way.
    expect(withIcons(['%% @icon-size: 2\nA["mio:peon X"]'], own, { size: 1 }).sources[0]).toContain(
      "fak:fa-mio--peon--2",
    );
  });

  it("takes the icons out of the text when they are off", () => {
    const { sources, pack, missing } = withIcons(
      ['A["lucide:database Datos"] -- "mio:pawn sigue" --> B["lucide:no-existe Fin 10:30"]'],
      own,
      { draw: false },
    );
    expect(sources[0]).toBe('A["Datos"] -- "sigue" --> B["lucide:no-existe Fin 10:30"]');
    expect(pack).toBeUndefined();
    expect(missing).toEqual([[]]);
  });

  it("leaves alone what only looks like an icon", () => {
    const source =
      'flowchart LR\n  A["Inicio 10:30 h"] --> B["http://ejemplo.org"] --> C["nota:importante"]' +
      '\n  C --> D["fa:fa-car"] --> E["correo a@lucide:database"]';
    const { sources, pack, missing } = withIcons([source], own);
    expect(sources[0]).toBe(source);
    expect(pack).toBeUndefined();
    expect(missing).toEqual([[]]);
  });

  it("lists the names of a known collection that name no icon", () => {
    const { sources, missing } = withIcons(['A["lucide:no-existe Texto"]'], own);
    expect(sources[0]).toBe('A["lucide:no-existe Texto"]');
    expect(missing).toEqual([["lucide:no-existe"]]);
  });
});

describe("withStroke", () => {
  it("scales every line width an icon writes by stroke / 2", () => {
    const body =
      '<g stroke-width="2"><path stroke-width=\'1\' d="M0 0"/>' +
      '<circle style="stroke-width: 3px; fill: none" r="1"/></g>';
    expect(withStroke(body, 1.5)).toBe(
      '<g stroke-width="1.5"><path stroke-width=\'0.75\' d="M0 0"/>' +
        '<circle style="stroke-width: 2.25px; fill: none" r="1"/></g>',
    );
    expect(withStroke(body, 2)).toBe(body);
    expect(withStroke('<path d="M0 0" fill="currentColor"/>', 1.5)).toBe(
      '<path d="M0 0" fill="currentColor"/>',
    );
  });

  it("draws the packed icons at 1.5 by default, or at the width asked for", () => {
    const { collections } = iconCollections();
    const source = ['A["lucide:database Datos"]'];
    expect(collections.get("lucide")!.icons.database!.body).toContain('stroke-width="2"');
    const body = (stroke?: number) =>
      withIcons(source, collections, { stroke, size: 1 }).pack!.icons["lucide--database"]!.body;
    expect(body()).toContain('stroke-width="1.5"');
    expect(body(2)).toContain('stroke-width="2"');
  });
});

describe("iconCollections", () => {
  it("adds the collections in iconos/ next to the document, and warns about the rest", () => {
    const dir = tempDir();
    mkdirSync(path.join(dir, "iconos"));
    writeFileSync(path.join(dir, "iconos", "mio.json"), JSON.stringify(OWN));
    writeFileSync(path.join(dir, "iconos", "otro-mio.json"), JSON.stringify(OWN));
    writeFileSync(path.join(dir, "iconos", "roto.json"), "{ no es JSON");
    writeFileSync(path.join(dir, "iconos", "lista.json"), JSON.stringify(["a"]));
    writeFileSync(path.join(dir, "iconos", "notas.txt"), "no se lee");
    const { collections, warnings } = iconCollections(dir);
    expect(collections.get("mio")).toEqual(OWN);
    expect(collections.has("lucide")).toBe(true);
    expect(warnings).toHaveLength(3);
    expect(warnings.join("\n")).toMatch(/lista\.json: not an Iconify icon collection/);
    expect(warnings.join("\n")).toMatch(/roto\.json: not valid JSON/);
    expect(warnings.join("\n")).toMatch(/otro-mio\.json: .* already has the prefix "mio"/);
  });

  it("lets the document's own collection replace a shipped one of the same name", () => {
    const dir = tempDir();
    mkdirSync(path.join(dir, "iconos"));
    writeFileSync(
      path.join(dir, "iconos", "lucide.json"),
      JSON.stringify({ ...OWN, prefix: "lucide" }),
    );
    expect(Object.keys(iconCollections(dir).collections.get("lucide")!.icons)).toEqual([
      "peon",
      "ancho",
    ]);
  });
});

const browser = testBrowser();

describe.skipIf(!browser && !browserRequired)("icons in a converted document", () => {
  it("draws them as vector when on, and warns about a missing one", async () => {
    const dir = tempDir();
    mkdirSync(path.join(dir, "iconos"));
    writeFileSync(path.join(dir, "iconos", "mio.json"), JSON.stringify(OWN));
    const input = path.join(dir, "doc.md");
    writeFileSync(
      input,
      "```mermaid\nflowchart LR\n" +
        '  A["lucide:database Datos"] --> B["mio:peon Jugada"] --> C["lucide:no-existe Fin"]\n' +
        "```\n",
    );
    const pool = new BrowserPool();
    try {
      for (const layout of ["classic", "smart"] as const) {
        const doc = await renderDocument(
          input,
          { config: false, overrides: { mermaidLayout: layout, icons: true } },
          pool,
          true,
        );
        const icons = doc.html.match(/<svg[^>]*class="label-icon"/g) ?? [];
        expect(icons).toHaveLength(2);
        expect(doc.html).not.toMatch(/lucide:database|mio:peon|fak:fa-/);
        // A line icon keeps its lines: no fill, the text's colour; no node gradient on it.
        const icon = /<svg[^>]*class="label-icon"[^>]*>([\s\S]*?)<\/svg>/.exec(doc.html)![1]!;
        expect(icon).toMatch(/style="fill: none !important; stroke: currentColor !important/);
        expect(icon).toContain("stroke-width: 1.5 !important");
        expect(icon).not.toMatch(/url\(#/);
        // About two lines tall by default, above the text: the box's label is a column.
        expect(icon).toContain('class="mdr-icon-2"');
        expect(doc.html).toMatch(/\.node \.label-icon:has\(\.mdr-icon-2\)\{[^}]*height:2\.4em/);
        expect(doc.html).toContain("lucide:no-existe");
        expect(doc.diagnostics.map((d) => d.message)).toContain(
          'no icon "no-existe" in the icon collection "lucide"; it stays as text',
        );
      }
    } finally {
      await pool.close();
    }
  });

  it("leaves them out by default, with a note for -v", async () => {
    const input = path.join(tempDir(), "doc.md");
    writeFileSync(
      input,
      '```mermaid\nflowchart LR\n  A["lucide:database Datos"] --> B[Fin]\n```\n',
    );
    const pool = new BrowserPool();
    try {
      const doc = await renderDocument(input, { config: false }, pool, true);
      expect(doc.html).not.toMatch(/class="label-icon"|lucide:database/);
      expect(doc.html).toContain("Datos");
      expect(doc.notes.map((n) => n.message)).toContain(
        "icons are off: 1 left out of the diagram (--icons or icons: true draws them)",
      );
    } finally {
      await pool.close();
    }
  });
});
