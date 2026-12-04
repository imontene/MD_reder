import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { convertFile } from "../src/convert.js";
import { LITERATA_FACES } from "../src/assets.js";
import { BrowserSession } from "../src/render/browser.js";
import { popularScienceFontFaceCss } from "../src/render/fonts.js";
import { browserRequired, fixture, iccProfile, tempDir, testBrowser } from "./helpers.js";

const browser = testBrowser();

/** Fonts Chrome falls back to on Linux, Windows and macOS: none should reach the PDF. */
const SYSTEM_FONT = /\/BaseFont \/[A-Z]{6}\+(DejaVu|Liberation|Noto|Arial|SegoeUI|Helvetica|Times)/;

async function openPdf(file: string) {
  const task = getDocument({ data: new Uint8Array(readFileSync(file)) });
  return { doc: await task.promise, close: () => task.destroy() };
}

async function pdfOutline(file: string): Promise<string[]> {
  const { doc, close } = await openPdf(file);
  const titles: string[] = [];
  const walk = (items: { title: string; items: unknown[] }[] | null, depth: number) => {
    for (const item of items ?? []) {
      titles.push("  ".repeat(depth) + item.title);
      walk(item.items as typeof items, depth + 1);
    }
  };
  walk(await doc.getOutline(), 0);
  await close();
  return titles;
}

async function pageSize(file: string): Promise<number[]> {
  const { doc, close } = await openPdf(file);
  const view = (await doc.getPage(1)).view.map(Math.round);
  await close();
  return view;
}

/** Smallest x of the text on page 1, in PDF points: where the left margin ends. */
async function leftmostText(file: string): Promise<number> {
  const { doc, close } = await openPdf(file);
  const content = await (await doc.getPage(1)).getTextContent();
  const xs = content.items
    .filter((item) => "str" in item && item.str.trim() !== "")
    .map((item) => ("transform" in item ? (item.transform as number[])[4]! : Infinity));
  await close();
  return Math.min(...xs);
}

async function pdfText(file: string): Promise<{ pages: number; text: string }> {
  const { doc, close } = await openPdf(file);
  let text = "";
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await (await doc.getPage(i)).getTextContent();
    text += content.items.map((item) => ("str" in item ? item.str : "")).join(" ") + "\n";
  }
  const pages = doc.numPages;
  await close();
  // Text runs are split differently per platform (e.g. "Mermaid   error" on Windows):
  // collapse whitespace so assertions only depend on the words.
  return { pages, text: text.replace(/\s+/g, " ") };
}

describe.skipIf(!browser && !browserRequired)("PDF rendering", () => {
  it("finds a browser", () => {
    expect(browser, "no Chromium-based browser found; set MDRENDER_BROWSER").toBeDefined();
  });

  it("renders headings, tables, task lists, code and images to PDF with Manrope", async () => {
    const output = path.join(tempDir(), "sample.pdf");
    const result = await convertFile({ input: fixture("sample.md"), output, format: "pdf" });
    expect(result.diagnostics).toEqual([]);

    const bytes = readFileSync(output);
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");

    const raw = bytes.toString("latin1");
    // Fontsource's static Manrope keeps the variable font's family name ("ManropeExtraLight").
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+Manrope\w*-Regular/);
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+Manrope\w*-SemiBold/);
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+JetBrainsMono-Regular/);
    // Static fonts must be embedded as TrueType, not as Type 3 glyph procedures.
    expect(raw).not.toMatch(/\/Subtype\s*\/Type3/);
    // Two embedded images (PNG and SVG rasterized/embedded as XObjects or paths).
    expect(raw).toMatch(/\/Subtype\s*\/Image/);

    const { pages, text } = await pdfText(output);
    expect(pages).toBe(1);
    expect(text).toContain("Documento de prueba");
    expect(text).toContain("ñandú");
    expect(text).toContain("Ecuaciones y diagramas");
    expect(text).toContain("saludar");
  });

  it("sets the text in Inter with --font inter, header and footer included", async () => {
    const output = path.join(tempDir(), "inter.pdf");
    const result = await convertFile({
      input: fixture("document.md"),
      output,
      format: "pdf",
      overrides: { font: "inter" },
    });
    expect(result.diagnostics).toEqual([]);
    const raw = readFileSync(output).toString("latin1");
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+Inter-Regular/);
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+Inter-SemiBold/);
    expect(raw).not.toContain("Manrope");
    expect(raw).not.toMatch(SYSTEM_FONT);
  });

  it("sets the academic theme in STIX Two Text and Inter, with its title block", async () => {
    const output = path.join(tempDir(), "academic.pdf");
    const result = await convertFile({ input: fixture("academic.md"), output, format: "pdf" });
    expect(result.diagnostics).toEqual([]);
    const raw = readFileSync(output).toString("latin1");
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+STIXTwoText-Regular/);
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+STIXTwoText-Bold/);
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+STIXTwoText-Italic/);
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+Inter-Bold/);
    expect(raw).not.toContain("Manrope");
    expect(raw).not.toMatch(/\/Subtype\s*\/Type3/);
    expect(raw).not.toMatch(SYSTEM_FONT);

    const { pages, text } = await pdfText(output);
    expect(pages).toBe(1);
    // The kicker is uppercase and tracked: its letters come out one by one.
    expect(text.replaceAll(" ", "")).toContain("RESEARCHARTICLEKineticsatlowtemperature");
    expect(text).toContain("We measured the conversion");
    expect(text).toContain("Fig. 1. Conversion over time.");
    expect(text).toContain("Keywords: catalysis, kinetics");
  });

  it("prints the magazine theme with a full-bleed cover and a footer on later pages", async () => {
    const output = path.join(tempDir(), "magazine.pdf");
    const result = await convertFile({ input: fixture("magazine.md"), output, format: "pdf" });
    expect(result.diagnostics).toEqual([]);
    expect(result.notes).toContainEqual({ message: "cover: picture 2" });
    const raw = readFileSync(output).toString("latin1");
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+Inter-ExtraBold/);
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+Newsreader\w*-Italic/);
    expect(raw).not.toMatch(/\/Subtype\s*\/Type3/);
    expect(raw).not.toMatch(SYSTEM_FONT);

    // Page 1 is the cover with its picture; the footer starts on page 2.
    const doc = await getDocument({ data: new Uint8Array(readFileSync(output)) }).promise;
    expect(doc.numPages).toBe(2);
    const first = await doc.getPage(1);
    const ops = await first.getOperatorList();
    const { OPS } = await import("pdfjs-dist/legacy/build/pdf.mjs");
    expect(ops.fnArray).toContain(OPS.paintImageXObject);
    const second = await doc.getPage(2);
    const text = (await second.getTextContent()).items
      .map((i) => ("str" in i ? i.str : ""))
      .join("");
    expect(text.replaceAll(" ", "")).toContain("ALPHAZEROCHESS·NOVIEMBREDE2026");
  });

  it("prints the preprint theme in Computer Modern, numbered, with the stamp on page 1", async () => {
    const output = path.join(tempDir(), "preprint.pdf");
    const result = await convertFile({ input: fixture("preprint.md"), output, format: "pdf" });
    expect(result.diagnostics).toEqual([]);
    const raw = readFileSync(output).toString("latin1");
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+CMUSerif-Roman/);
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+CMUSerif-Bold/);
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+KaTeX_Main-Regular/);
    expect(raw).not.toMatch(/\/Subtype\s*\/Type3/);
    expect(raw).not.toMatch(SYSTEM_FONT);

    const { pages, text } = await pdfText(output);
    expect(pages).toBe(1);
    expect(text).toContain("1 Introducción");
    expect(text).toContain("(1)");
    expect(text).toContain("Tabla 1: Parámetros ajustados.");
    // The "[1]" marker is placed apart, so it may come out after the item's text.
    expect(text).toContain("Autor A. Título de ejemplo.");
    expect(text).toContain("[1]");
    expect(text).toContain("preprint:2026.0042v1");
    // No running head on page 1.
    expect(text.toUpperCase()).not.toContain("PREPRINT — 22");
  });

  it("prints the open_access theme with its record on page 1", async () => {
    const output = path.join(tempDir(), "open-access.pdf");
    const result = await convertFile({ input: fixture("open-access.md"), output, format: "pdf" });
    expect(result.diagnostics).toEqual([]);
    const raw = readFileSync(output).toString("latin1");
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+SourceSerif4\w*-Regular/);
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+Inter-Bold/);
    expect(raw).not.toMatch(/\/Subtype\s*\/Type3/);
    expect(raw).not.toMatch(SYSTEM_FONT);

    const { pages, text } = await pdfText(output);
    expect(pages).toBe(1);
    expect(text.replaceAll(" ", "")).toContain("ACCESOABIERTO");
    expect(text).toContain("Pérez A. Cinética de conversión. Ciencia Abierta. 2026.");
    expect(text).toContain("1. Introducción");
    expect(text).toContain("1 de 1");
    expect(text).not.toContain("2. Financiamiento");
  });

  it("writes the document title into the PDF metadata", async () => {
    const output = path.join(tempDir(), "basic.pdf");
    await convertFile({ input: fixture("basic.md"), output, format: "pdf" });
    const { doc, close } = await openPdf(output);
    const { info } = (await doc.getMetadata()) as { info: { Title?: string } };
    await close();
    expect(info.Title).toBe("Documento de prueba");
  });
});

describe.skipIf(!browser && !browserRequired)("Literata", () => {
  it("embeds each static instance as TrueType, never as Type 3", async () => {
    const samples = LITERATA_FACES.map(
      ({ family, weight, style }) =>
        `<p style="font-family: '${family}'; font-weight: ${weight}; font-style: ${style}">` +
        `Capítulo 1912 <span style="font-variant: small-caps">versalitas</span> αβγ</p>`,
    ).join("");
    const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
      ${popularScienceFontFaceCss()}
      body { font-synthesis: none; font-variant-numeric: oldstyle-nums; }
      </style></head><body>${samples}</body></html>`;
    const session = await BrowserSession.open(browser!);
    try {
      const raw = Buffer.from((await session.printPdf(html, {})).pdf).toString("latin1");
      for (const name of [
        "LiterataText-Regular",
        "LiterataText-Italic",
        "LiterataText-SemiBold",
        "LiterataText-SemiBoldItalic",
        "LiterataSmall-Regular",
        "LiterataSmall-Italic",
        "LiterataDisplay-SemiBold",
        "LiterataDisplay-Italic",
      ]) {
        expect(raw).toMatch(new RegExp(`/BaseFont /[A-Z]{6}\\+${name}\\b`));
      }
      expect(raw).not.toMatch(/\/Subtype\s*\/Type3/);
      expect(raw).not.toMatch(SYSTEM_FONT);
    } finally {
      await session.close();
    }
  });
});

describe.skipIf(!browser && !browserRequired)("math and diagrams", () => {
  it("embeds KaTeX fonts for equations", async () => {
    const output = path.join(tempDir(), "math.pdf");
    const result = await convertFile({ input: fixture("math.md"), output, format: "pdf" });
    expect(result.diagnostics).toEqual([]);

    const raw = readFileSync(output).toString("latin1");
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+KaTeX_Main-Regular/);
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+KaTeX_Math-Italic/);
    expect(raw).not.toMatch(/\/Subtype\s*\/Type3/);
    const { text } = await pdfText(output);
    expect(text).toContain("Precios como $5 y $10");
  });

  it("renders the eight Mermaid diagram types", async () => {
    const output = path.join(tempDir(), "mermaid.pdf");
    const result = await convertFile({ input: fixture("mermaid.md"), output, format: "pdf" });
    expect(result.diagnostics).toEqual([]);

    const { text } = await pdfText(output);
    // One label from each diagram: flowchart, sequence, class, state, ER, gantt, pie, mindmap.
    for (const label of [
      "Mermaid",
      "Chromium",
      "Documento",
      "Borrador",
      "AUTOR",
      "Fundaciones",
      "Diseño",
      "Ecuaciones",
    ]) {
      expect(text).toContain(label);
    }
    expect(text).not.toContain("Mermaid error");
  });

  it("inlines diagrams as SVG in HTML output, without scripts", async () => {
    const output = path.join(tempDir(), "mermaid.html");
    const result = await convertFile({ input: fixture("mermaid.md"), output, format: "html" });
    expect(result.diagnostics).toEqual([]);

    const html = readFileSync(output, "utf8");
    expect(html.match(/<svg[^>]+id="mermaid-[\d-]+"/g)).toHaveLength(8);
    expect(html).not.toMatch(/<script/i);
  });

  it("reports LaTeX and Mermaid errors with lines and still writes the file", async () => {
    const output = path.join(tempDir(), "errors.pdf");
    const result = await convertFile({ input: fixture("errors.md"), output, format: "pdf" });

    expect(result.diagnostics.map((d) => [d.severity, d.line])).toEqual([
      ["error", 3],
      ["error", 5],
      ["error", 10],
    ]);
    expect(result.diagnostics[1]!.message).toMatch(/^Mermaid: /);
    const { text } = await pdfText(output);
    expect(text).toContain("Mermaid error");
  });
});

describe.skipIf(!browser && !browserRequired)("document layout", () => {
  it("prints header, page-number footer, bookmarks and highlighted code", async () => {
    const output = path.join(tempDir(), "document.pdf");
    // The classic theme: Anti-Gravity's tracked uppercase labels read letter by letter in pdf.js
    // (tests/antigravity.test.ts covers them).
    const result = await convertFile({
      input: fixture("document.md"),
      output,
      format: "pdf",
      overrides: { theme: "light" },
    });
    expect(result.diagnostics).toEqual([]);

    const { pages, text } = await pdfText(output);
    expect(pages).toBe(2);
    expect(text).toContain("1 / 2");
    expect(text).toContain("2 / 2");
    // Header "{title} | | {date}" on every page, plus the title block.
    expect(text.match(/Informe técnico/g)?.length).toBeGreaterThanOrEqual(3);
    expect(text).toContain("Advertencia");
    expect(text).toContain("Una nota al pie simple.");

    expect(await pdfOutline(output)).toEqual([
      "Informe técnico",
      "  Introducción",
      "  Código",
      "    Lenguaje desconocido",
      "  Notas",
    ]);

    const raw = readFileSync(output).toString("latin1");
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+JetBrainsMono-Italic/); // highlighted comments
    // The header and footer carry their own copy of the text font.
    expect(raw).not.toMatch(SYSTEM_FONT);
  });

  it("honours page size, orientation and the page-numbers switch", async () => {
    const output = path.join(tempDir(), "letter.pdf");
    await convertFile({
      input: fixture("basic.md"),
      output,
      format: "pdf",
      overrides: {
        pageSize: "Letter",
        orientation: "landscape",
        margin: "1in",
        pageNumbers: false,
      },
    });
    expect(await pageSize(output)).toEqual([0, 0, 792, 612]);
    const { text } = await pdfText(output);
    expect(text).not.toContain("1 / 1");
  });
});

describe.skipIf(!browser && !browserRequired)("page size, orientation and margins", () => {
  const mm = (value: number) => (value * 72) / 25.4;
  // Chrome rounds margins to whole CSS pixels (10 mm = 37.8 px → 37 px), so allow ~1.5 pt.
  const expectNear = (actual: number, expected: number) =>
    expect(Math.abs(actual - expected)).toBeLessThan(1.5);

  it("defaults to Letter portrait with 10 mm margins", async () => {
    const output = path.join(tempDir(), "default.pdf");
    await convertFile({ input: fixture("basic.md"), output, format: "pdf", config: false });
    expect(await pageSize(output)).toEqual([0, 0, 612, 792]);
    expectNear(await leftmostText(output), mm(10));
  });

  it.each([
    ["A4", "portrait", [0, 0, 596, 842]],
    ["Legal", "portrait", [0, 0, 612, 1008]],
    ["Legal", "landscape", [0, 0, 1008, 612]],
  ] as const)("prints %s %s", async (pageSize_, orientation, expected) => {
    const output = path.join(tempDir(), "size.pdf");
    await convertFile({
      input: fixture("basic.md"),
      output,
      format: "pdf",
      config: false,
      overrides: { pageSize: pageSize_, orientation },
    });
    expect(await pageSize(output)).toEqual(expected);
  });

  it("applies a single left margin on top of the shorthand", async () => {
    const output = path.join(tempDir(), "left.pdf");
    await convertFile({
      input: fixture("basic.md"),
      output,
      format: "pdf",
      config: false,
      overrides: { margin: "10mm", marginLeft: "40mm" },
    });
    expectNear(await leftmostText(output), mm(40));
  });

  // Inter maps its tabular figures to private-use code points; with them, Chromium wrote
  // U+E072 for a tabular "1" and pdf.js, which ignores /ActualText, lost the digits.
  it.each(["light", "academic_basic", "tech_magazine", "popular_science"] as const)(
    "writes table digits as text pdf.js extracts (%s, Inter's tabular figures)",
    async (theme) => {
      const dir = tempDir();
      const input = path.join(dir, "digits.md");
      writeFileSync(
        input,
        "# Cifras\n\n| Medida | Valor |\n|---|---:|\n| Alfa | 1234567890 |\n| Beta | −0,001 |\n",
      );
      const output = path.join(dir, "digits.pdf");
      const result = await convertFile({
        input,
        output,
        format: "pdf",
        config: false,
        overrides: { theme, font: "inter" },
      });
      expect(result.diagnostics).toEqual([]);
      const { text } = await pdfText(output);
      expect(text).toContain("1234567890");
      expect(text).toContain("−0,001");
      expect(text).not.toMatch(/[-]/);
    },
  );
});

describe.skipIf(!browser && !browserRequired)("magazine key ideas", () => {
  const render = async (markdown: string) => {
    const dir = tempDir();
    const input = path.join(dir, "doc.md");
    writeFileSync(input, markdown);
    const output = path.join(dir, "doc.pdf");
    const result = await convertFile({
      input,
      output,
      format: "pdf",
      config: false,
      overrides: { theme: "tech_magazine" },
    });
    expect(result.diagnostics).toEqual([]);
    return readFileSync(output).toString("latin1");
  };

  it("sets notes in Fraunces, embedded only when a note is there", async () => {
    const note = "> [!NOTE]\n> **Idea clave**\n>\n> El sistema lo redescubrió desde cero.\n";
    const raw = await render(`Texto.\n\n${note}`);
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+Fraunces\w*-SemiBold/);
    expect(raw).not.toMatch(SYSTEM_FONT);
    expect(await render("Texto.\n\n> [!TIP]\n> Un consejo.\n")).not.toContain("Fraunces");
  });
});

describe.skipIf(!browser && !browserRequired)("magazine layout", () => {
  /** A long article: many titles of different kinds between paragraphs of varied length. */
  function article(): string {
    let seed = 2;
    const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const words =
      "la red aprende de cada partida y ajusta sus estimaciones sobre qué jugadas conviene mirar".split(
        " ",
      );
    const paragraph = (min: number, max: number) => {
      const n = min + Math.floor(next() * (max - min));
      const text = Array.from({ length: n }, () => words[Math.floor(next() * words.length)]).join(
        " ",
      );
      return `${text[0]!.toUpperCase()}${text.slice(1)}.`;
    };
    const parts = ["---", "title: Revista", "---", "", "Texto inicial del artículo.", ""];
    for (let k = 1; k <= 10; k++) {
      parts.push(`## Sección ${k} con un título largo`, "");
      for (let j = 0; j < 1 + Math.floor(next() * 3); j++) parts.push(paragraph(15, 90), "");
      parts.push(`#### Apartado ${k}`, "", paragraph(20, 70), "");
    }
    return parts.join("\n");
  }

  it("prints the cover alone, then two columns where no title ends a column", async () => {
    const dir = tempDir();
    const input = path.join(dir, "doc.md");
    writeFileSync(input, article());
    const output = path.join(dir, "doc.pdf");
    const result = await convertFile({
      input,
      output,
      format: "pdf",
      config: false,
      overrides: { theme: "tech_magazine" },
    });
    expect(result.diagnostics).toEqual([]);

    const doc = await getDocument({ data: new Uint8Array(readFileSync(output)) }).promise;
    expect(doc.numPages).toBeGreaterThan(3);
    const pageText = async (n: number) => {
      const page = await doc.getPage(n);
      const { width } = page.getViewport({ scale: 1 });
      const items = (await page.getTextContent()).items
        .filter((item) => "str" in item && item.str.trim() && item.transform[5] > 70)
        .map((item) => {
          const { str, transform } = item as { str: string; transform: number[] };
          return {
            str,
            x: transform[4]!,
            y: transform[5]!,
            column: transform[4]! < width / 2 ? 0 : 1,
          };
        });
      return { width, items };
    };

    // Page 1: the cover only.
    expect((await pageText(1)).items.map((i) => i.str).join(" ")).not.toContain("Texto inicial");
    for (let n = 2; n <= doc.numPages; n++) {
      const { width, items } = await pageText(n);
      // Two columns between 16 mm side margins (45.4 pt).
      if (n < doc.numPages) expect(new Set(items.map((i) => i.column))).toEqual(new Set([0, 1]));
      expect(Math.min(...items.map((i) => i.x))).toBeGreaterThanOrEqual(44);
      expect(Math.min(...items.map((i) => i.x))).toBeLessThan(48);
      expect(width).toBeGreaterThan(590);
      // Every title has at least two lines of its section under it, in the same column.
      for (const title of items.filter((i) => /^(Sección \d|Apartado \d)/.test(i.str))) {
        const below = items.filter(
          (i) =>
            i.column === title.column &&
            i.y < title.y - 1 &&
            !/Sección|título|Apartado/.test(i.str),
        );
        expect(
          new Set(below.map((i) => Math.round(i.y))).size,
          `${title.str} on page ${n}`,
        ).toBeGreaterThanOrEqual(2);
      }
    }
    await doc.cleanup();
  });
});

/** A solid-colour PNG of the given size. */
function png(width: number, height: number): Buffer {
  const table = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (data: Buffer) => {
    let c = 0xffffffff;
    for (const byte of data) c = table[(c ^ byte) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, 0x60)]);
  const pixels = deflateSync(Buffer.concat(Array.from({ length: height }, () => row)));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", pixels),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

describe.skipIf(!browser && !browserRequired)("page-tall figures", () => {
  const caption = "Una figura muy alta con una leyenda larga que ocupa varias líneas en la columna";

  /** Per page: its text and the width / height of each image drawn on it. */
  const render = async (theme: string, wide: boolean) => {
    const dir = tempDir();
    writeFileSync(path.join(dir, "alta.png"), png(300, 1600));
    const input = path.join(dir, "doc.md");
    const image = `![${caption}](alta.png${wide ? "#wide" : ""})`;
    writeFileSync(input, `Texto antes.\n\n${image}\n\nTexto después.\n`);
    const output = path.join(dir, "doc.pdf");
    const result = await convertFile({
      input,
      output,
      format: "pdf",
      config: false,
      overrides: { theme },
    });
    expect(result.diagnostics).toEqual([]);
    const doc = await getDocument({ data: new Uint8Array(readFileSync(output)) }).promise;
    const pages: { text: string; ratios: number[] }[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const items = (await page.getTextContent()).items;
      const text = items.map((i) => ("str" in i ? i.str : "")).join(" ");
      // Follow the transformation matrix to the size each image is drawn at.
      const ops = await page.getOperatorList();
      const ratios: number[] = [];
      const stack: number[][] = [];
      let m = [1, 0, 0, 1, 0, 0];
      ops.fnArray.forEach((fn, i) => {
        if (fn === OPS.save) stack.push(m);
        else if (fn === OPS.restore) m = stack.pop() ?? m;
        else if (fn === OPS.transform) {
          const [a, b, c, d, e, f] = ops.argsArray[i] as number[];
          const [A, B, C, D, E, F] = m as [number, number, number, number, number, number];
          m = [
            a! * A + b! * C,
            a! * B + b! * D,
            c! * A + d! * C,
            c! * B + d! * D,
            e! * A + f! * C + E,
            e! * B + f! * D + F,
          ];
        } else if (fn === OPS.paintImageXObject) {
          ratios.push(Math.hypot(m[0]!, m[1]!) / Math.hypot(m[2]!, m[3]!));
        }
      });
      pages.push({ text: text.replace(/\s+/g, " "), ratios });
    }
    await doc.cleanup();
    return pages;
  };

  it.each([
    ["academic_basic", false],
    ["academic_basic", true],
    ["tech_magazine", false],
    ["tech_magazine", true],
  ])("in %s (wide: %s) keep their caption on their page, in proportion", async (theme, wide) => {
    const pages = await render(theme, wide);
    // The image once, in its proportions, with its caption on the same page (it used to land
    // alone on the next one); no page is left without text.
    const withImage = pages.filter((p) => p.ratios.length > 0);
    expect(withImage).toHaveLength(1);
    expect(withImage[0]!.ratios).toHaveLength(1);
    expect(withImage[0]!.ratios[0]).toBeCloseTo(300 / 1600, 2);
    expect(withImage[0]!.text).toContain("leyenda larga");
    for (const page of pages) expect(page.text.replace(/\d/g, "").trim()).not.toBe("");
  });
});

describe.skipIf(!browser && !browserRequired)("academic captions", () => {
  const long =
    "con un texto lo bastante largo como para ocupar más de una línea a todo el ancho de la página";
  const document = [
    "---",
    "theme: academic_basic",
    "---",
    "",
    "Un párrafo que presenta la tabla y el diagrama.",
    "",
    `**Tabla 1.** Epígrafe de la tabla ${long}.`,
    "",
    "| Columna | Valor |",
    "| ------- | ----- |",
    "| Alfa    | 1     |",
    "| Omega   | 2     |",
    "",
    "```mermaid",
    "flowchart LR",
    "  N1[Nodo uno] --> N2[Nodo dos]",
    "```",
    "",
    `**Figura 2.** Epígrafe del diagrama ${long}.`,
    "",
  ].join("\n");

  it("print table and diagram captions under them, across both columns", async () => {
    const dir = tempDir();
    const input = path.join(dir, "doc.md");
    writeFileSync(input, document);
    const output = path.join(dir, "doc.pdf");
    const result = await convertFile({ input, output, format: "pdf", config: false });
    expect(result.diagnostics).toEqual([]);
    const doc = await getDocument({ data: new Uint8Array(readFileSync(output)) }).promise;
    expect(doc.numPages).toBe(1);
    const page = await doc.getPage(1);
    const { width } = page.getViewport({ scale: 1 });
    const items = (await page.getTextContent()).items.flatMap((item) =>
      "str" in item && item.str.trim()
        ? [{ str: item.str, x: item.transform[4]!, y: item.transform[5]!, w: item.width }]
        : [],
    );
    const find = (text: string) => items.find((i) => i.str.includes(text))!;
    // PDF y grows upwards: a caption under its table or diagram has a smaller y.
    expect(find("Epígrafe de la tabla").y).toBeLessThan(find("Omega").y);
    expect(find("Epígrafe del diagrama").y).toBeLessThan(find("Nodo dos").y);
    // Across both columns: the first line of each caption runs past the middle of the page.
    for (const label of ["Epígrafe de la tabla", "Epígrafe del diagrama"]) {
      const line = items.filter((i) => Math.abs(i.y - find(label).y) < 1);
      expect(Math.min(...line.map((i) => i.x))).toBeLessThan(width / 3);
      expect(Math.max(...line.map((i) => i.x + i.w))).toBeGreaterThan((width * 2) / 3);
    }
    // In Inter, not in the text's serif.
    expect(readFileSync(output).toString("latin1")).toMatch(/\/BaseFont \/[A-Z]{6}\+Inter-Bold/);
    await doc.cleanup();
  });
});

describe.skipIf(!browser && !browserRequired)("wide tables in the magazine's columns", () => {
  const path_ = "checkpoints/bds01/cont/reinforcement/iter_0803.pt";
  const document = [
    "Texto antes de las tablas.",
    "",
    "| Corta | Valor |",
    "| ----- | ----- |",
    "| Alfa  | 1     |",
    "",
    "| Campo | Ruta                | Nota |",
    "| ----- | ------------------- | ---- |",
    `| Origen | \`${path_}\` | Ancha |`,
    "",
    `| A | B | C | D | E | F |`,
    `| - | - | - | - | - | - |`,
    `| \`${path_}\` | \`${path_}\` | \`${path_}\` | \`${path_}\` | \`${path_}\` | ULTIMA |`,
    "",
  ].join("\n");

  it("keep narrow tables in their column and spread wide ones across the page", async () => {
    const dir = tempDir();
    const input = path.join(dir, "doc.md");
    writeFileSync(input, document);
    const output = path.join(dir, "doc.pdf");
    const result = await convertFile({
      input,
      output,
      format: "pdf",
      config: false,
      overrides: { theme: "tech_magazine" },
    });
    expect(result.diagnostics).toEqual([]);
    const doc = await getDocument({ data: new Uint8Array(readFileSync(output)) }).promise;
    const items: { str: string; x: number; right: number }[] = [];
    let width = 0;
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      width = page.getViewport({ scale: 1 }).width;
      for (const item of (await page.getTextContent()).items) {
        if ("str" in item && item.str.trim()) {
          items.push({
            str: item.str,
            x: item.transform[4]!,
            right: item.transform[4]! + item.width,
          });
        }
      }
    }
    await doc.cleanup();
    const find = (text: string) =>
      items.find((i) => i.str.toLowerCase().includes(text.toLowerCase()))!;
    // The narrow table stays in one column: none of its cells crosses the middle of the page.
    for (const cell of ["Corta", "Valor", "Alfa"]) {
      const { x, right } = find(cell);
      expect(right < width / 2 || x > width / 2, cell).toBe(true);
    }
    // The wide one spans the columns: its last cell sits in the right half.
    expect(find("Ancha").x).toBeGreaterThan(width / 2);
    // The widest wraps its cells rather than running off the page: its last column is printed.
    expect(find("ULTIMA").right).toBeLessThan(width);
  });
});

describe.skipIf(!browser && !browserRequired)("popular_science book", () => {
  it("prints the book with its first pages, page numbers in the contents and notes per chapter", async () => {
    const output = path.join(tempDir(), "book.pdf");
    const result = await convertFile({ input: fixture("book.md"), output, format: "pdf" });
    expect(result.diagnostics).toEqual([]);
    const raw = readFileSync(output).toString("latin1");
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+LiterataText-Regular/);
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+LiterataDisplay-SemiBold/);
    expect(raw).toMatch(/\/BaseFont \/[A-Z]{6}\+Inter-SemiBold/);
    expect(raw).not.toMatch(/\/Subtype\s*\/Type3/);
    expect(raw).not.toMatch(SYSTEM_FONT);
    expect(await pageSize(output)).toEqual([0, 0, 612, 792]);

    const { doc, close } = await openPdf(output);
    const pages: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const content = await (await doc.getPage(i)).getTextContent();
      const text = content.items.map((item) => ("str" in item ? item.str : "")).join(" ");
      pages.push(text.replace(/\s+/g, " ").trim());
    }
    await close();
    const pageOf = (text: string) => pages.findIndex((page) => page.includes(text)) + 1;
    // Letter-spaced capitals come out one letter at a time: compare them without spaces.
    const spaced = (page: string | undefined) => (page ?? "").replaceAll(" ", "").toUpperCase();

    // Title, copyright, dedication and contents, each on its own page.
    expect(pages[0]).toContain("Libro de prueba");
    expect(spaced(pages[0])).toContain("EDITORIALC");
    expect(pages[1]).toContain("© 2026 Autora B");
    expect(pages[2]).toContain("Para quien lea.");
    expect(spaced(pages[3])).toContain("CONTENIDO");

    // The contents give the page each chapter opens on (its title, in the opener).
    const opener1 = pageOf("«Una cita.»");
    const opener2 = pages.findIndex((page, i) => i > 3 && page.includes("Segundo capítulo")) + 1;
    const bibliography = pages.findIndex((page, i) => i > 3 && page.includes("Bibliografía")) + 1;
    expect(opener1).toBeGreaterThan(4);
    expect(pages[3]).toMatch(
      new RegExp(
        `Primer capítulo ${opener1} .*Segundo capítulo ${opener2} .*Bibliografía ${bibliography}`,
      ),
    );
    expect(pages.join(" ")).not.toContain("000");

    // The opener is a page of its own; the chapter's text follows, under a running head.
    expect(pages[opener1 - 1]).not.toContain("Texto del primer capítulo");
    const text1 = pageOf("Texto del primer capítulo");
    expect(text1).toBe(opener1 + 1);
    expect(spaced(pages[text1 - 1])).toContain("LIBRODEPRUEBA");
    expect(spaced(pages[text1 - 1])).toContain("1·PRIMERCAPÍTULO");
    // Each chapter's notes close it, before the next opener.
    const notesOf = (n: number) =>
      pages.findIndex((page) => spaced(page).includes(`NOTASDELCAPÍTULO${n}`)) + 1;
    expect(notesOf(1)).toBe(text1);
    expect(notesOf(1)).toBeLessThan(opener2);
    expect(notesOf(2)).toBeGreaterThan(opener2);
  });

  it("warns about a running head that does not fit, and prints a chapter's short title", async () => {
    const dir = tempDir();
    const input = path.join(dir, "heads.md");
    const title =
      "De cómo la luz, que parecía instantánea, resultó tener una velocidad finita y medible";
    const body = "Texto. ".repeat(900);
    const render = async (heading: string) => {
      writeFileSync(input, `---\ntitle: Libro de prueba\n---\n\n${heading}\n\n${body}\n`);
      const output = path.join(dir, "heads.pdf");
      const result = await convertFile({
        input,
        output,
        format: "pdf",
        config: false,
        overrides: { theme: "popular_science" },
      });
      const { text } = await pdfText(output);
      return { diagnostics: result.diagnostics, text: text.replaceAll(" ", "").toUpperCase() };
    };

    const long = await render(`# ${title}`);
    expect(long.diagnostics).toEqual([
      expect.objectContaining({
        severity: "warning",
        line: 5,
        message: expect.stringContaining("does not fit on one line beside the book's"),
      }),
    ]);

    const short = await render(`# ${title} {short="La luz tiene velocidad"}`);
    expect(short.diagnostics).toEqual([]);
    expect(short.text).toContain("1·LALUZTIENEVELOCIDAD");
    expect(short.text).toContain("DECÓMOLALUZ");
  });

  it("writes the book as continuous HTML, without page numbers in the contents", async () => {
    const output = path.join(tempDir(), "book.html");
    const result = await convertFile({ input: fixture("book.md"), output, format: "html" });
    expect(result.diagnostics).toEqual([]);
    const html = readFileSync(output, "utf8");
    expect(html).toContain('<header class="doc-header book-title">');
    expect(html).toContain('<nav class="toc book-toc" id="ps-contents">');
    expect(html).not.toContain('class="toc-page');
    expect(html).toContain('<section class="chapter" id="cap-1" data-chapter="1">');
    expect(html).toContain("<title>Libro de prueba</title>");
  });

  it("prints the printer's PDF: chapters on right-hand pages, side notes on the outer side", async () => {
    const output = path.join(tempDir(), "book.pdf");
    const profile = path.join(path.dirname(output), "imprenta.icc");
    writeFileSync(profile, iccProfile("Coated FOGRA39 (ISO 12647-2:2004)"));
    const result = await convertFile({
      input: fixture("book.md"),
      output,
      format: "pdf",
      overrides: {
        target: "both",
        cropMarks: true,
        padPages: 4,
        outputProfile: profile,
        outputCondition: "FOGRA39",
      },
    });
    // The fixture's opener picture is 240 × 80 px, for a page 11 inches high.
    expect(result.diagnostics.map((d) => d.message)).toEqual([
      expect.stringMatching(
        /^print: "img\/gradiente\.png" prints at \d+ ppi and will look blurred/,
      ),
    ]);
    const printOutput = path.join(path.dirname(output), "book.print.pdf");
    expect(result.outputs).toEqual([output, printOutput]);
    expect(await pageSize(output)).toEqual([0, 0, 612, 792]);

    const { decodePDFRawStream, PDFArray, PDFDocument, PDFName, PDFRawStream } =
      await import("pdf-lib");
    const printedBytes = readFileSync(printOutput);
    const printed = await PDFDocument.load(printedBytes, { updateMetadata: false });

    // PDF/X-4: version, output intent, metadata; no device RGB, black text in black ink.
    const raw = printedBytes.toString("latin1");
    expect(raw.startsWith("%PDF-1.6")).toBe(true);
    expect(raw).toContain("<pdfxid:GTS_PDFXVersion>PDF/X-4</pdfxid:GTS_PDFXVersion>");
    const intents = printed.catalog.lookup(PDFName.of("OutputIntents"), PDFArray);
    expect(String(intents.lookup(0))).toContain("/OutputConditionIdentifier (FOGRA39)");
    expect(printed.getTitle()).toBe("Libro de prueba");
    expect(printed.catalog.get(PDFName.of("Outlines"))).toBeUndefined();
    let content = "";
    for (const [, object] of printed.context.enumerateIndirectObjects()) {
      if (!(object instanceof PDFRawStream)) continue;
      const kind = String(object.dict.get(PDFName.of("Subtype")) ?? "");
      if (
        kind === "/Image" ||
        object.dict.has(PDFName.of("N")) ||
        object.dict.has(PDFName.of("Length1"))
      )
        continue;
      if (kind === "/XML" || String(object.dict.get(PDFName.of("Type"))) === "/ObjStm") continue;
      content += Buffer.from(decodePDFRawStream(object).decode()).toString("latin1");
    }
    expect(content).toMatch(/\bTj\b/);
    expect(content).not.toMatch(/\s(rg|RG)\s/);
    expect(content).toContain("0 0 0 1 k");
    expect(content).toMatch(/\/PsRGB cs [\d.]+ [\d.]+ [\d.]+ sc/);
    // The colour operators Chromium's output uses once converted (render/pdfx.ts): a new one
    // means Chromium changed and the conversion must be checked again.
    const colourOperators = new Set(
      [...content.matchAll(/(?<=\s)(rg|RG|g|G|k|K|cs|CS|sc|SC|scn|SCN)(?=\s)/g)].map((m) => m[1]),
    );
    const known = ["CS", "K", "SC", "SCN", "cs", "k", "sc", "scn"];
    expect([...colourOperators].filter((op) => !known.includes(op!))).toEqual([]);
    const objects = [...printed.context.enumerateIndirectObjects()].map(([, object]) =>
      String(object instanceof PDFRawStream ? object.dict : object),
    );
    expect(objects.join("\n")).not.toMatch(/\/(ColorSpace|CS) \/DeviceRGB/);
    const boxOf = (i: number, name: string) =>
      printed
        .getPage(i)
        .node.lookup(PDFName.of(name), PDFArray)
        .asArray()
        .map((n) => (n as import("pdf-lib").PDFNumber).asNumber());
    const trims = printed.getPages().map((_, i) => boxOf(i, "TrimBox"));
    expect(printed.getPageCount() % 4).toBe(0);
    for (const [i, trim] of trims.entries()) {
      // Letter, with 3 mm of bleed and room for the crop marks around it.
      expect(trim[2]! - trim[0]!).toBeCloseTo(612, 0);
      expect(trim[3]! - trim[1]!).toBeCloseTo(792, 0);
      const bleed = boxOf(i, "BleedBox");
      expect(bleed[2]! - bleed[0]!).toBeCloseTo(612 + 17, 0);
      const media = boxOf(i, "MediaBox");
      expect(media[2]! - media[0]!).toBeGreaterThan(bleed[2]! - bleed[0]! + 40);
      expect(printed.getPage(i).node.get(PDFName.of("Annots"))).toBeUndefined();
    }

    const { doc, close } = await openPdf(printOutput);
    const pages: { text: string; items: { str: string; x: number }[] }[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const content = await (await doc.getPage(i)).getTextContent();
      const items = content.items
        .filter((item) => "str" in item)
        .map((item) => ({
          str: (item as { str: string }).str,
          x: ((item as { transform: number[] }).transform[4] ?? 0) - trims[i - 1]![0]!,
        }));
      pages.push({
        text: items
          .map((item) => item.str)
          .join(" ")
          .replace(/\s+/g, " "),
        items,
      });
    }
    await close();
    const pageOf = (text: string, from = 0) =>
      pages.findIndex((page, i) => i >= from && page.text.includes(text)) + 1;

    // Title, copyright, dedication; a blank page, without folio; the contents and each chapter
    // on the right.
    expect(pageOf("Libro de prueba")).toBe(1);
    expect(pageOf("Para quien lea.")).toBe(3);
    expect(pages[3]!.text.trim()).toBe("");
    const contents =
      pages.findIndex((page) => page.text.replaceAll(" ", "").includes("CONTENIDO")) + 1;
    expect(contents).toBe(5);
    const opener1 = pageOf("«Una cita.»");
    const opener2 = pageOf("Segundo capítulo", contents);
    expect(opener1 % 2).toBe(1);
    expect(opener2 % 2).toBe(1);
    expect(pages[contents - 1]!.text).toMatch(
      new RegExp(`Primer capítulo ${opener1} .*Segundo capítulo ${opener2}`),
    );

    // Chapter 1's text falls on a left-hand page: its side note sits left of the text there.
    const text1 = pageOf("Texto del primer capítulo");
    expect(text1 % 2).toBe(0);
    const xOf = (page: number, text: string) =>
      pages[page - 1]!.items.find((item) => item.str.includes(text))!.x;
    expect(xOf(text1, "Término")).toBeLessThan(xOf(text1, "Texto del primer"));
    // The folio of a left-hand page is on its left, inside the trimmed page.
    const folio = xOf(text1, String(text1));
    expect(folio).toBeGreaterThan(0);
    expect(folio).toBeLessThan(xOf(text1, "Texto del primer"));
  });

  it("makes the printer's PDF only of a book, as PDF, and from the command line", async () => {
    const dir = tempDir();
    await expect(
      convertFile({
        input: fixture("book.md"),
        output: path.join(dir, "book.html"),
        format: "html",
        overrides: { target: "print" },
      }),
    ).rejects.toThrow(/--target print makes a printer's PDF/);
    await expect(
      convertFile({
        input: fixture("book.md"),
        output: path.join(dir, "book.pdf"),
        format: "pdf",
        overrides: { target: "print" },
      }),
    ).rejects.toThrow(/needs the printer's CMYK colour profile/);

    const input = path.join(dir, "fm.md");
    writeFileSync(input, "---\ntheme: popular_science\ntarget: print\n---\n\n# Uno\n\nTexto.\n");
    const result = await convertFile({ input, output: path.join(dir, "fm.html"), format: "html" });
    expect(result.options.target).toBe("screen");
    expect(result.outputs).toEqual([path.join(dir, "fm.html")]);
    expect(result.diagnostics.map((d) => d.message)).toEqual([
      expect.stringMatching(/^"target" is ignored in the front matter/),
    ]);
  });
});
