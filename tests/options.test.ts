import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_OPTIONS,
  mergeOptions,
  normalizeOptions,
  OptionsError,
  parseMargin,
  resolveMargins,
  unknownOptions,
} from "../src/options.js";
import { contentWidthPx } from "../src/render/page.js";
import { effectiveMermaidTheme, headerFooterSpaceWarnings } from "../src/convert.js";

describe("parseMargin", () => {
  it.each([
    ["20mm", ["20mm", "20mm", "20mm", "20mm"]],
    ["15mm 20mm", ["15mm", "20mm", "15mm", "20mm"]],
    ["1cm 2cm 3cm", ["1cm", "2cm", "3cm", "2cm"]],
    ["1in 0.5in 1in 0.75in", ["1in", "0.5in", "1in", "0.75in"]],
  ])("expands %s like CSS", (margin, [top, right, bottom, left]) => {
    expect(parseMargin(margin)).toEqual({ top, right, bottom, left });
  });

  it.each(["", "20", "20 mm", "-5mm", "1mm 2mm 3mm 4mm 5mm", "2em"])("rejects %j", (margin) => {
    expect(() => parseMargin(margin)).toThrow(OptionsError);
  });
});

describe("normalizeOptions", () => {
  const base = path.resolve("/docs");

  it("accepts camelCase and kebab-case keys, case-insensitive choices", () => {
    expect(
      normalizeOptions(
        { "page-size": "letter", pageNumbers: false, "mermaid-theme": "Dark", toc_depth: 2 },
        "test",
        base,
      ),
    ).toEqual({ pageSize: "Letter", pageNumbers: false, mermaidTheme: "dark", tocDepth: 2 });
  });

  it("ignores unknown keys and null values (front matter can hold other metadata)", () => {
    expect(normalizeOptions({ tags: ["a"], title: null, author: "Ana" }, "test", base)).toEqual({
      author: "Ana",
    });
  });

  it("formats YAML dates and resolves CSS paths against the base directory", () => {
    const options = normalizeOptions(
      { date: new Date("2026-10-04T00:00:00Z"), css: ["estilo.css", "/abs/b.css"] },
      "test",
      base,
    );
    expect(options.date).toBe("2026-10-04");
    expect(options.css).toEqual([path.resolve(base, "estilo.css"), path.resolve("/abs/b.css")]);
  });

  it.each([
    [{ pageSize: "B5" }, /test: "pageSize" must be one of: A3, A4/],
    [{ landscape: "yes" }, /"landscape" must be true or false/],
    [{ tocDepth: 9 }, /"tocDepth" must be a whole number from 1 to 6/],
    [{ margin: "2em" }, /test: "margin": invalid margin "2em"/],
    [{ css: [1] }, /"css" must be a file path or a list/],
  ])("rejects invalid values: %j", (raw, message) => {
    expect(() => normalizeOptions(raw, "test", base)).toThrow(message);
  });

  it("names keys with a custom label", () => {
    expect(() =>
      normalizeOptions({ pageSize: "B5" }, "command line", base, () => "--page-size"),
    ).toThrow("command line: --page-size must be one of");
  });
});

describe("title block options", () => {
  it("accepts affiliations and keywords as text or a list", () => {
    const options = normalizeOptions(
      {
        theme: "Academic_Basic",
        kicker: "Artículo",
        affiliations: "Universidad de Ejemplo",
        keywords: ["a", 2],
        abstract: "Resumen.",
      },
      "front matter",
      process.cwd(),
    );
    expect(options).toEqual({
      theme: "academic_basic",
      kicker: "Artículo",
      affiliations: ["Universidad de Ejemplo"],
      keywords: ["a", "2"],
      abstract: "Resumen.",
    });
  });
});

describe("mergeOptions", () => {
  it("applies layers in order over the defaults", () => {
    const merged = mergeOptions(
      { pageSize: "Letter", toc: true },
      { pageSize: "A5" },
      { orientation: "landscape" },
    );
    expect(merged).toEqual({
      ...DEFAULT_OPTIONS,
      pageSize: "A5",
      toc: true,
      orientation: "landscape",
    });
  });

  it("puts the academic theme's defaults under every layer", () => {
    const academic = mergeOptions({ theme: "academic_basic" });
    expect(academic).toMatchObject({ margin: "18mm 8mm", fontSize: "9.5pt", font: "inter" });
    // The theme may come from a later layer, and any layer still wins over its defaults.
    const merged = mergeOptions({ fontSize: "10pt" }, { theme: "academic_basic", font: "manrope" });
    expect(merged).toMatchObject({ margin: "18mm 8mm", fontSize: "10pt", font: "manrope" });
    expect(mergeOptions({ theme: "light" }).margin).toBe(DEFAULT_OPTIONS.margin);
  });

  it("accumulates stylesheets and never mutates the defaults", () => {
    const merged = mergeOptions({ css: ["/a.css"] }, { css: ["/b.css"] });
    expect(merged.css).toEqual(["/a.css", "/b.css"]);
    expect(DEFAULT_OPTIONS.css).toEqual([]);
  });
});

describe("contentWidthPx", () => {
  it("computes the text column width in CSS pixels", () => {
    expect(contentWidthPx("A4", false, { left: "20mm", right: "20mm" })).toBe(643);
    expect(contentWidthPx("Letter", true, { left: "1in", right: "1in" })).toBe(864);
  });
});

describe("effectiveMermaidTheme", () => {
  it("follows the page theme unless set explicitly", () => {
    // Anti-Gravity (the default) colours "base" with its tokens.
    expect(effectiveMermaidTheme(mergeOptions())).toBe("base");
    expect(effectiveMermaidTheme(mergeOptions({ theme: "antigravity-dark" }))).toBe("base");
    expect(effectiveMermaidTheme(mergeOptions({ theme: "light" }))).toBe("neutral");
    expect(effectiveMermaidTheme(mergeOptions({ theme: "dark" }))).toBe("dark");
    expect(effectiveMermaidTheme(mergeOptions({ theme: "dark", mermaidTheme: "forest" }))).toBe(
      "forest",
    );
  });
});

describe("page defaults and layout options", () => {
  it("defaults to Letter, portrait and 10 mm margins", () => {
    const options = mergeOptions();
    expect(options.pageSize).toBe("Letter");
    expect(options.orientation).toBe("portrait");
    expect(resolveMargins(options)).toEqual({
      top: "10mm",
      right: "10mm",
      bottom: "10mm",
      left: "10mm",
    });
  });

  it("accepts A4 and Legal in any letter case", () => {
    for (const [raw, size] of [
      ["a4", "A4"],
      ["LEGAL", "Legal"],
      ["letter", "Letter"],
    ]) {
      expect(normalizeOptions({ "page-size": raw }, "test", "/").pageSize).toBe(size);
    }
  });

  it("sets single margins on top of the shorthand", () => {
    const options = mergeOptions(
      normalizeOptions({ margin: "15mm", "margin-left": "30mm", marginTop: " 1in " }, "test", "/"),
    );
    expect(resolveMargins(options)).toEqual({
      top: "1in",
      right: "15mm",
      bottom: "15mm",
      left: "30mm",
    });
  });

  it("lets a later --margin replace single margins from earlier layers", () => {
    const config = { marginLeft: "40mm", marginBottom: "25mm" };
    expect(resolveMargins(mergeOptions(config, { margin: "12mm" }))).toEqual({
      top: "12mm",
      right: "12mm",
      bottom: "12mm",
      left: "12mm",
    });
    // A later single margin still overrides an earlier shorthand.
    expect(resolveMargins(mergeOptions({ margin: "12mm" }, { marginRight: "5mm" })).right).toBe(
      "5mm",
    );
  });

  it("rejects invalid single margins", () => {
    expect(() => normalizeOptions({ marginLeft: "mucho" }, "test", "/")).toThrow(
      /test: "marginLeft" must be a length in mm, cm, in or px/,
    );
    expect(() => normalizeOptions({ "margin-top": "10mm 20mm" }, "test", "/")).toThrow(
      OptionsError,
    );
  });

  it("reads orientation, with landscape: true/false as a shorthand", () => {
    expect(normalizeOptions({ orientation: "Landscape" }, "t", "/").orientation).toBe("landscape");
    expect(normalizeOptions({ landscape: true }, "t", "/").orientation).toBe("landscape");
    expect(normalizeOptions({ landscape: false }, "t", "/").orientation).toBe("portrait");
    expect(() => normalizeOptions({ orientation: "diagonal" }, "t", "/")).toThrow(
      /must be one of: portrait, landscape/,
    );
  });
});

describe("unknownOptions", () => {
  it("ignores known keys in either style and suggests the closest one", () => {
    expect(unknownOptions({ pageSize: 1, "page-size": 1, landscape: true, margin_top: 1 })).toEqual(
      [],
    );
    expect(unknownOptions({ pagesize: 1, margn: 1, "toc-dpth": 1, colour: 1 })).toEqual([
      { key: "pagesize", suggestion: "pageSize" },
      { key: "margn", suggestion: "margin" },
      { key: "toc-dpth", suggestion: "toc-depth" },
      { key: "colour", suggestion: undefined },
    ]);
  });
});

describe("icons and iconSize", () => {
  it("leave the icons out by default; when on, about two lines tall", () => {
    expect(DEFAULT_OPTIONS.icons).toBe(false);
    expect(DEFAULT_OPTIONS.iconSize).toBe(2);
    expect(normalizeOptions({ icons: true, "icon-size": "1" }, "x", "/")).toEqual({
      icons: true,
      iconSize: 1,
    });
    for (const bad of ["3", 0, "grande", 1.5])
      expect(() => normalizeOptions({ iconSize: bad }, "x", "/")).toThrow(OptionsError);
  });
});

describe("iconStroke", () => {
  it("defaults to 1.5 and takes a number from 0.5 to 4", () => {
    expect(DEFAULT_OPTIONS.iconStroke).toBe(1.5);
    expect(normalizeOptions({ "icon-stroke": "2" }, "x", "/")).toEqual({ iconStroke: 2 });
    expect(normalizeOptions({ iconStroke: 1.25 }, "x", "/")).toEqual({ iconStroke: 1.25 });
    for (const bad of ["", "fino", 0, 5])
      expect(() => normalizeOptions({ iconStroke: bad }, "x", "/")).toThrow(OptionsError);
  });
});

describe("mermaidLayout", () => {
  it("defaults to classic and accepts classic or smart in either key style and any case", () => {
    expect(DEFAULT_OPTIONS.mermaidLayout).toBe("smart");
    expect(normalizeOptions({ "mermaid-layout": "Smart" }, "front matter", "/")).toEqual({
      mermaidLayout: "smart",
    });
    expect(normalizeOptions({ mermaidLayout: "classic" }, "front matter", "/")).toEqual({
      mermaidLayout: "classic",
    });
  });

  it("rejects other modes, the deferred ai mode included", () => {
    expect(() => normalizeOptions({ mermaidLayout: "ai" }, "x", "/")).toThrow(OptionsError);
    expect(() => normalizeOptions({ mermaidLayout: "dagre" }, "x", "/")).toThrow(OptionsError);
  });

  it("is suggested for a misspelled key", () => {
    expect(unknownOptions({ "mermaid-layot": "smart" })).toEqual([
      { key: "mermaid-layot", suggestion: "mermaid-layout" },
    ]);
  });
});

describe("headerFooterSpaceWarnings", () => {
  const margins = (top: string, bottom: string) => ({ top, bottom, left: "10mm", right: "10mm" });

  it("accepts 10 mm or more, including the same length in other units", () => {
    expect(headerFooterSpaceWarnings(margins("10mm", "1cm"), true, true)).toEqual([]);
    expect(headerFooterSpaceWarnings(margins("0.39in", "15mm"), true, true)).toEqual([]);
  });

  it("warns per side only when that side has a header or footer", () => {
    const warnings = headerFooterSpaceWarnings(margins("6mm", "5mm"), true, false);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]!.message).toMatch(/header may overlap the text: top margin is 6mm/);
    expect(headerFooterSpaceWarnings(margins("6mm", "5mm"), false, true)[0]!.message).toMatch(
      /footer may overlap the text: bottom margin is 5mm.*--no-page-numbers/,
    );
    expect(headerFooterSpaceWarnings(margins("2mm", "2mm"), false, false)).toEqual([]);
  });
});

describe("printer's PDF options", () => {
  it("prints for the screen by default, with 3 mm of bleed and pages in pairs", () => {
    expect(mergeOptions({})).toMatchObject({
      target: "screen",
      bleed: "3mm",
      cropMarks: false,
      padPages: 2,
    });
  });

  it("validates the target, the bleed and the page multiple", () => {
    const raw = { target: "both", bleed: "0.125in", "crop-marks": true, "pad-pages": "16" };
    expect(normalizeOptions(raw, "cli", "/")).toEqual({
      target: "both",
      bleed: "0.125in",
      cropMarks: true,
      padPages: 16,
    });
    expect(() => normalizeOptions({ target: "paper" }, "cli", "/")).toThrow(OptionsError);
    expect(() => normalizeOptions({ bleed: "11mm" }, "cli", "/")).toThrow(/at most 10mm/);
    expect(() => normalizeOptions({ bleed: "ancho" }, "cli", "/")).toThrow(OptionsError);
    expect(() => normalizeOptions({ padPages: 0 }, "cli", "/")).toThrow(/from 1 to 64/);
    expect(() => normalizeOptions({ padPages: 2.5 }, "cli", "/")).toThrow(OptionsError);
  });

  it("reads the printer's profile relative to where it is given, and the PDF/X level", () => {
    expect(mergeOptions({}).pdfx).toBe("x4");
    const raw = {
      "output-profile": "perfiles/FOGRA39.icc",
      "output-condition": "FOGRA39",
      pdfx: "none",
    };
    expect(normalizeOptions(raw, "cli", "/libro")).toEqual({
      outputProfile: path.resolve("/libro", "perfiles/FOGRA39.icc"),
      outputCondition: "FOGRA39",
      pdfx: "none",
    });
    expect(() => normalizeOptions({ pdfx: "x1a" }, "cli", "/")).toThrow(OptionsError);
  });
});

describe("popular_science options", () => {
  it("sets the book's page, type and contents by default", () => {
    expect(mergeOptions({ theme: "popular_science" })).toMatchObject({
      pageSize: "Letter",
      margin: "24mm 22.9mm 26mm 24mm",
      fontSize: "10.25pt",
      font: "inter",
      justify: true,
      tocDepth: 1,
      mermaidTheme: "neutral",
    });
  });

  it("reads the book's front matter fields", () => {
    const raw = {
      theme: "popular_science",
      publisher: "Editorial",
      edition: "Primera edición",
      isbn: 9780000000000,
      copyright: "© 2026",
      credits: "Diseño: A.",
      dedication: "A B.",
      "running-title": "Corto",
      "accent-secondary": "#e4572e",
    };
    expect(normalizeOptions(raw, "fm", "/")).toEqual({
      theme: "popular_science",
      publisher: "Editorial",
      edition: "Primera edición",
      isbn: "9780000000000",
      copyright: "© 2026",
      credits: "Diseño: A.",
      dedication: "A B.",
      runningTitle: "Corto",
      accentSecondary: "#e4572e",
    });
    expect(() => normalizeOptions({ accentSecondary: "not a colour!" }, "fm", "/")).toThrow(
      OptionsError,
    );
  });
});
