/**
 * `mdrender icons` (src/icons.ts): which icon collections there are, which icons they hold,
 * found by a word, and drawn in a catalogue.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { main } from "../src/cli.js";
import { ExitCode } from "../src/exit-codes.js";
import { iconGroups, searchIcons } from "../src/icons.js";
import { iconCollections, type IconCollection } from "../src/render/mermaid-icons.js";
import { browserRequired, tempDir, testBrowser } from "./helpers.js";

async function run(args: string[]) {
  let out = "";
  let err = "";
  const code = await main(args, { out: (t) => (out += t), err: (t) => (err += t) });
  return { code, out, err };
}

const MINE: IconCollection = {
  prefix: "mio",
  width: 24,
  height: 24,
  icons: {
    peon: { body: '<circle cx="12" cy="8" r="4" fill="currentColor"/>' },
    torre: { body: '<rect x="6" y="4" width="12" height="16" fill="currentColor"/>' },
    alfil: { body: '<path d="M12 2v20" stroke="currentColor"/>' },
  },
  aliases: { pawn: { parent: "peon" } },
  categories: { Piezas: ["torre", "peon", "no-hay"] },
};

describe("iconGroups", () => {
  it("keeps the categories in order, then the icons in none", () => {
    expect(iconGroups(MINE)).toEqual([
      { title: "Piezas", names: ["torre", "peon"] },
      { title: "Other", names: ["alfil"] },
    ]);
    expect(iconGroups({ ...MINE, categories: undefined })).toEqual([
      { title: undefined, names: ["alfil", "peon", "torre"] },
    ]);
  });
});

describe("searchIcons", () => {
  const { collections } = iconCollections();

  it("finds a word at the start of a name or of one of its parts, aliases too", () => {
    expect(searchIcons([MINE], "pe")).toEqual(["mio:peon"]);
    expect(searchIcons([MINE], "paw")).toEqual(["mio:pawn"]);
    const red = searchIcons(collections.values(), "red");
    expect(red).toContain("lucide:redo");
    expect(red).toContain("imma-ia:red-densa");
    expect(red).not.toContain("lucide:credit-card");
  });

  it("wants every word", () => {
    expect(searchIcons(collections.values(), "rey negro")).toEqual(["imma-chess:rey-negro"]);
  });
});

describe("mdrender icons", () => {
  it("lists the shipped collections and how to use them", async () => {
    const { code, out } = await run(["icons", "--dir", tempDir()]);
    expect(code).toBe(ExitCode.Ok);
    expect(out).toMatch(/^collection\s+icons\s+license/);
    expect(out).toMatch(/lucide\s+\d{4}\s+ISC\s+built in\s+Lucide/);
    expect(out).toMatch(/imma-chess\s+12\s+Apache 2\.0\s+built in/);
    expect(out).toMatch(/imma-ia\s+36\s+Apache 2\.0\s+built in/);
    expect(out).toContain("mdrender icons --search <text>");
  });

  it("adds the document's own collections, and answers to «iconos» too", async () => {
    const dir = tempDir();
    mkdirSync(path.join(dir, "iconos"));
    writeFileSync(path.join(dir, "iconos", "mio.json"), JSON.stringify(MINE));
    writeFileSync(path.join(dir, "iconos", "roto.json"), "{");
    const { code, out, err } = await run(["iconos", "--dir", dir]);
    expect(code).toBe(ExitCode.Ok);
    expect(out).toMatch(/mio\s+3\s+—\s+iconos\/\s+mio/);
    expect(err).toMatch(/warning: iconos[/\\]roto\.json: not valid JSON/);
  });

  it("lists one collection's icons by category", async () => {
    const dir = tempDir();
    mkdirSync(path.join(dir, "iconos"));
    writeFileSync(path.join(dir, "iconos", "mio.json"), JSON.stringify(MINE));
    const { code, out } = await run(["icons", "mio", "--dir", dir]);
    expect(code).toBe(ExitCode.Ok);
    expect(out).toBe(
      "mio (mio): 3 icons, —, iconos/\n\nPiezas:\n  mio:torre\n  mio:peon\n\nOther:\n  mio:alfil\n\n" +
        "1 other names (aliases) also work; --search finds them.\n",
    );
  });

  it("finds icons by a word, and says when none has it", async () => {
    const found = await run(["icons", "--search", "rey negro"]);
    expect(found.code).toBe(ExitCode.Ok);
    expect(found.out).toBe("imma-chess:rey-negro\n");
    const scoped = await run(["icons", "imma-ia", "-s", "red"]);
    expect(scoped.out).toBe("imma-ia:red-densa\n");
    const none = await run(["icons", "-s", "zzzz-nada"]);
    expect(none.code).toBe(ExitCode.Usage);
    expect(none.err).toContain('no icon name holds "zzzz-nada"');
  });

  it("refuses an unknown collection and a catalogue that is neither HTML nor PDF", async () => {
    const unknown = await run(["icons", "no-existe"]);
    expect(unknown.code).toBe(ExitCode.Usage);
    expect(unknown.err).toContain('no icon collection "no-existe"; there are: lucide, imma-chess');
    const wrong = await run(["icons", "--catalog", path.join(tempDir(), "c.png")]);
    expect(wrong.code).toBe(ExitCode.Usage);
    expect(wrong.err).toContain("must be a .html or .pdf file");
  });

  it("writes an HTML catalogue with every icon drawn and nothing that runs from an icon", async () => {
    const dir = tempDir();
    mkdirSync(path.join(dir, "iconos"));
    const sly = {
      ...MINE,
      icons: {
        ...MINE.icons,
        mal: { body: '<script>alert(1)</script><path d="M0 0" onclick="alert(2)"/>' },
      },
    };
    writeFileSync(path.join(dir, "iconos", "mio.json"), JSON.stringify(sly));
    const out = path.join(dir, "catalogo.html");
    const { code } = await run(["icons", "mio", "--dir", dir, "--catalog", out]);
    expect(code).toBe(ExitCode.Ok);
    const html = readFileSync(out, "utf8");
    expect(html.match(/<li data-name=/g)).toHaveLength(4);
    expect(html).toContain('data-name="mio:torre"');
    expect(html).toContain("<h3>Piezas</h3>");
    expect(html).not.toContain("alert(");
    expect(html).toContain('<input id="filter"');
  });
});

describe("mdrender icons --icon-stroke", () => {
  it("draws the catalogue's lines at 1.5 by default, or at the width asked for", async () => {
    const dir = tempDir();
    const thin = path.join(dir, "fino.html");
    const thick = path.join(dir, "grueso.html");
    expect((await run(["icons", "imma-chess", "--catalog", thin])).code).toBe(ExitCode.Ok);
    expect(
      (await run(["icons", "imma-chess", "--catalog", thick, "--icon-stroke", "2"])).code,
    ).toBe(ExitCode.Ok);
    expect(readFileSync(thin, "utf8")).toContain('stroke-width="1.5"');
    expect(readFileSync(thin, "utf8")).not.toContain('stroke-width="2"');
    expect(readFileSync(thick, "utf8")).toContain('stroke-width="2"');
    const bad = await run(["icons", "--icon-stroke", "9"]);
    expect(bad.code).toBe(ExitCode.Usage);
    expect(bad.err).toContain("--icon-stroke must be a number from 0.5 to 4");
  });
});

const browser = testBrowser();

describe.skipIf(!browser && !browserRequired)("mdrender icons --catalog x.pdf", () => {
  it("prints the catalogue to PDF", async () => {
    const out = path.join(tempDir(), "imma.pdf");
    const { code } = await run(["icons", "imma-chess", "--catalog", out]);
    expect(code).toBe(ExitCode.Ok);
    expect(existsSync(out)).toBe(true);
    expect(readFileSync(out).subarray(0, 5).toString()).toBe("%PDF-");
  }, 60_000);
});
