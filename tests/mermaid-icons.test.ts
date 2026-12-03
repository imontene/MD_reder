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
      'A["fak:fa-imma-chess--rey-negro Jaque"]',
    );
  });

  it("rewrites a known icon for Mermaid and packs only the icons used", () => {
    const { sources, pack } = withIcons(
      ['flowchart LR\n  A["lucide:database Datos"] --> B["mio:pawn Jugada"]'],
      own,
    );
    expect(sources[0]).toContain('A["fak:fa-lucide--database Datos"]');
    expect(sources[0]).toContain('B["fak:fa-mio--pawn Jugada"]');
    expect(Object.keys(pack!.icons).sort()).toEqual(["lucide--database", "mio--pawn"]);
    // An alias takes its parent's drawing; each icon keeps its own size.
    expect(pack!.icons["mio--pawn"]).toMatchObject({ body: OWN.icons.peon!.body, width: 24 });
    expect(withIcons(['A["mio:ancho X"]'], own).pack!.icons["mio--ancho"]?.width).toBe(48);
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
    expect(withIcons(source, collections).pack!.icons["lucide--database"]!.body).toContain(
      'stroke-width="1.5"',
    );
    expect(withIcons(source, collections, 2).pack!.icons["lucide--database"]!.body).toContain(
      'stroke-width="2"',
    );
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
  it("draws them before the text, as vector, and warns about a missing one", async () => {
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
          { config: false, overrides: { mermaidLayout: layout } },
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
        expect(doc.html).toContain("lucide:no-existe");
        expect(doc.diagnostics.map((d) => d.message)).toContain(
          'no icon "no-existe" in the icon collection "lucide"; it stays as text',
        );
      }
    } finally {
      await pool.close();
    }
  });
});
