import { describe, expect, it } from "vitest";
import { renderMarkdown } from "../src/markdown/index.js";

const book = { chapters: true, figures: true, captions: true };

describe("unnumbered headings", () => {
  it("removes {-} and {.unnumbered} from a heading in any theme", () => {
    const { html, headings } = renderMarkdown("## Prólogo {-}\n\n## Epílogo {.unnumbered}");
    expect(html).toContain('<h2 id="pr%C3%B3logo">Prólogo</h2>');
    expect(html).toContain('<h2 id="ep%C3%ADlogo">Epílogo</h2>');
    expect(headings.map((h) => h.html)).toEqual(["Prólogo", "Epílogo"]);
  });

  it("leaves those headings out of the section numbers", () => {
    const { html } = renderMarkdown("## Prefacio {-}\n\n## Métodos\n\n## Resultados", {
      numberSections: "plain",
    });
    expect(html).toContain(">Prefacio</h2>");
    expect(html).toContain('<span class="secnum">1</span> Métodos');
    expect(html).toContain('<span class="secnum">2</span> Resultados');
  });

  it("keeps an escaped \\{-} as text", () => {
    const { html } = renderMarkdown("## Conjuntos \\{-}");
    expect(html).toContain(">Conjuntos {-}</h2>");
  });

  it("removes a short title, alone or with {-}, and keeps other braces as text", () => {
    const { html } = renderMarkdown(
      '## Largo {short="Corto"}\n\n## Prólogo {- short="Pró"}\n\n## Datos {x=1}\n\n## Escapado \\{short="no"}',
      { numberSections: "plain" },
    );
    expect(html).toContain('<h2 id="largo"><span class="secnum">1</span> Largo</h2>');
    expect(html).toContain('<h2 id="pr%C3%B3logo">Prólogo</h2>');
    expect(html).toContain("Datos {x=1}</h2>");
    expect(html).toContain("Escapado {short=&quot;no&quot;}</h2>");
  });
});

describe("alerts with a title", () => {
  it("takes the text after the marker as the title, with its formatting", () => {
    const { html } = renderMarkdown("> [!NOTE] En *pocas* palabras\n> El texto.");
    expect(html).toContain('<blockquote class="markdown-alert markdown-alert-note">');
    expect(html).toContain('<p class="markdown-alert-title">En <em>pocas</em> palabras</p>');
    expect(html).toContain("<p>El texto.</p>");
    expect(html).not.toContain("[!NOTE]");
  });

  it("keeps an escaped marker as a plain quote", () => {
    const { html } = renderMarkdown("> \\[!NOTE] Texto\n> más");
    expect(html).not.toContain("markdown-alert");
    expect(html).toContain("[!NOTE] Texto");
  });

  it("does not hyphenate the title", () => {
    const { html } = renderMarkdown("> [!NOTE] Corrimiento extraordinario\n> Desplazamiento.", {
      hyphenate: "es",
    });
    expect(html).toContain('<p class="markdown-alert-title">Corrimiento extraordinario</p>');
    expect(html).toContain("­");
  });

  it("gives side notes, terms and pull quotes no title of their own", () => {
    const { html } = renderMarkdown(
      "> [!SIDE]\n> Nota.\n\n> [!TERM] Megapársec\n> Unos 3,26 millones de años luz.\n\n> [!PULL]\n> Una cita.",
    );
    expect(html).toContain('<blockquote class="markdown-alert markdown-alert-side">\n<p>Nota.</p>');
    expect(html).toContain(
      '<blockquote class="markdown-alert markdown-alert-term">\n<p class="markdown-alert-title">Megapársec</p>',
    );
    expect(html).toContain(
      '<blockquote class="markdown-alert markdown-alert-pull">\n<p>Una cita.</p>',
    );
  });

  it("makes boxes and side notes of a book's alerts", () => {
    const { html } = renderMarkdown(
      "# Uno\n\n> [!TIP]\n> Consejo.\n\n> [!NOTE] Resumen\n> Texto.\n\n> [!SIDE] En este capítulo\n> - a\n\n> [!TERM] Término\n> Definición.\n\n> [!PULL]\n> Cita.",
      book,
    );
    expect(html).toContain('<aside class="box box-tip">\n<p class="box-title">Consejo</p>');
    expect(html).toContain('<aside class="box box-note">\n<p class="box-title">Resumen</p>');
    expect(html).toContain('<aside class="side">\n<p class="side-title">En este capítulo</p>');
    expect(html).toContain('<aside class="side term">\n<p class="side-term">Término</p>');
    expect(html).toContain('<aside class="side pull">\n<p>Cita.</p>\n</aside>');
    expect(html).not.toContain("blockquote");
  });

  it("does not hyphenate a book's side notes", () => {
    const { html } = renderMarkdown("# Uno\n\n> [!SIDE]\n> Desplazamiento.\n\nDesplazamiento.", {
      ...book,
      hyphenate: "es",
    });
    expect(html).toContain('<aside class="side">\n<p>Desplazamiento.</p>');
    expect(html).toContain("<p>Des­pla­za­mien­to.</p>");
  });
});

describe("chapters", () => {
  it("leaves documents alone unless asked", () => {
    const { html, chapters } = renderMarkdown("# Uno\n\nTexto.");
    expect(html).not.toContain("<section");
    expect(chapters).toEqual([]);
  });

  it("opens a section with its opener at each title", () => {
    const { html, chapters } = renderMarkdown(
      "[[toc]]\n\n# Una regla hecha de luz\n\nTexto.\n\n# Lo que no vemos\n\nMás.",
      book,
    );
    expect(html).toContain(
      '<section class="chapter" id="cap-1" data-chapter="1">\n<header class="opener">\n<p class="chapter-number">Capítulo <b>1</b></p>\n<h1 id="una-regla-hecha-de-luz">Una regla hecha de luz</h1>\n</header>\n<p>Texto.</p>\n</section>',
    );
    expect(html).toContain('<section class="chapter" id="cap-2" data-chapter="2">');
    // The table of contents stays before the first chapter.
    expect(html.indexOf("<!--toc:")).toBeLessThan(html.indexOf("<section"));
    expect(chapters).toEqual([
      {
        number: 1,
        title: "Una regla hecha de luz",
        id: "cap-1",
        headingId: "una-regla-hecha-de-luz",
        line: 3,
      },
      { number: 2, title: "Lo que no vemos", id: "cap-2", headingId: "lo-que-no-vemos", line: 7 },
    ]);
  });

  it("puts the picture and the epigraph after the title in the opener", () => {
    const { html, diagnostics } = renderMarkdown(
      "# Uno\n\n![Anillos](data:image/png;base64,AA==)\n\n> Somos una forma de que el universo se conozca.\n>\n> — Carl Sagan, *Cosmos*\n\nTexto.",
      book,
    );
    expect(diagnostics).toEqual([]);
    expect(html).toContain(
      '<p class="opener-image"><img src="data:image/png;base64,AA==" alt="Anillos"></p>\n<blockquote class="epigraph">',
    );
    expect(html).toContain('<p class="epigraph-source">— Carl Sagan, <em>Cosmos</em></p>');
    expect(html).toContain("</blockquote>\n</header>\n<p>Texto.</p>");
    // The opener's picture is not a numbered figure.
    expect(html).not.toContain("<figure");
  });

  it("takes an epigraph without an attribution, and no epigraph after the text", () => {
    const { html } = renderMarkdown(
      "# Uno\n\n> Solo la cita.\n\n# Dos\n\nTexto.\n\n> Una cita.",
      book,
    );
    expect(html).toContain(
      '<blockquote class="epigraph">\n<p>Solo la cita.</p>\n</blockquote>\n</header>',
    );
    expect(html).toContain("<p>Texto.</p>\n<blockquote>\n<p>Una cita.</p>");
    expect(html).not.toContain("epigraph-source");
  });

  it("does not number chapters marked {-} or after [[backmatter]]", () => {
    const { html, chapters } = renderMarkdown(
      "# Prólogo {-}\n\nA.\n\n# Uno\n\nB.\n\n[[backmatter]]\n\n# Agradecimientos\n\nC.",
      book,
    );
    expect(html).toContain('<section class="chapter unnumbered" id="cap-pr%C3%B3logo">');
    expect(html).toContain('<section class="chapter" id="cap-1" data-chapter="1">');
    expect(html).toContain(
      '<div class="backmatter">\n<section class="chapter unnumbered" id="cap-agradecimientos">\n<header class="opener">\n<h1',
    );
    expect(html).toMatch(/<p>C\.<\/p>\n<\/section>\n<\/div>/);
    expect(chapters.map((c) => c.number)).toEqual([undefined, 1, undefined]);
  });

  it("gives a chapter the short title of its running heads, keeping the title", () => {
    const { html, chapters } = renderMarkdown(
      '# Prólogo {- short="Antes"}\n\nA.\n\n# Una regla hecha de luz {short="La regla"}\n\nB.\n\n# Dos {short=""}',
      book,
    );
    expect(html).toContain('<section class="chapter unnumbered" id="cap-pr%C3%B3logo">');
    expect(html).toContain(">Una regla hecha de luz</h1>");
    expect(chapters).toMatchObject([
      { title: "Prólogo", short: "Antes", line: 1 },
      { number: 1, title: "Una regla hecha de luz", short: "La regla", line: 5 },
      { number: 2, title: "Dos", line: 9 },
    ]);
    expect(chapters[2]).not.toHaveProperty("short");
  });

  it("translates the chapter label", () => {
    const { html } = renderMarkdown("# One", { ...book, lang: "en" });
    expect(html).toContain('<p class="chapter-number">Chapter <b>1</b></p>');
  });

  it("warns about a picture right above a chapter title", () => {
    const { diagnostics } = renderMarkdown(
      "Intro.\n\n![x](data:image/png;base64,AA==)\n\n# Uno",
      book,
    );
    expect(diagnostics).toEqual([
      expect.objectContaining({
        severity: "warning",
        line: 3,
        message: expect.stringContaining("below the title"),
      }),
    ]);
  });
});

describe("notes per chapter", () => {
  const source = [
    "Antes[^pre].",
    "# Uno",
    "Texto[^a] y más[^b].",
    "# Dos",
    "Otra[^c] y otra vez[^a].",
    "[^pre]: Antes de todo.",
    "[^a]: Nota A.",
    "[^b]: Nota B.",
    "[^c]: Nota C.",
  ].join("\n\n");

  it("numbers the notes from 1 in each chapter and prints them at its end", () => {
    const { html } = renderMarkdown(source, book);
    expect(html).toContain(
      'Texto<sup class="note-ref"><a href="#nota-1-1" id="ref-1-1">1</a></sup> y más<sup class="note-ref"><a href="#nota-1-2" id="ref-1-2">2</a></sup>',
    );
    expect(html).toContain(
      'Otra<sup class="note-ref"><a href="#nota-2-1" id="ref-2-1">1</a></sup>',
    );
    expect(html).toContain(
      '<section class="notes">\n<p class="notes-title">Notas del capítulo 1</p>\n<ol class="notes-list">\n<li id="nota-1-1" class="note"><p>Nota A.',
    );
    expect(html).toMatch(/Nota C\.[^]*<\/ol>\n<\/section>\n<\/section>/);
    expect(html.indexOf("Nota B.")).toBeLessThan(html.indexOf('id="cap-2"'));
  });

  it("links a call from another chapter to the note's own chapter, with a warning", () => {
    const { html, diagnostics } = renderMarkdown(source, book);
    expect(html).toContain(
      'otra vez<sup class="note-ref"><a href="#nota-1-1" id="ref-1-1.1">1</a></sup>',
    );
    expect(html).toContain('<a href="#ref-1-1.1" class="note-backref">');
    expect(diagnostics).toEqual([
      expect.objectContaining({
        line: 9,
        message: expect.stringContaining("[^a] belongs to another chapter"),
      }),
    ]);
  });

  it("keeps the notes called before the first chapter at the end", () => {
    const { html } = renderMarkdown(source, book);
    expect(html).toContain(
      'Antes<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup>',
    );
    expect(html).toMatch(
      /<\/section>\n<hr class="footnotes-sep">\n<section class="footnotes">[^]*Antes de todo\./,
    );
  });

  it("titles the notes of an unnumbered chapter with its name", () => {
    const { html } = renderMarkdown("# Prólogo {-}\n\nUna[^1].\n\n[^1]: Nota.", book);
    expect(html).toContain('<p class="notes-title">Notas: Prólogo</p>');
    expect(html).toContain('<a href="#nota-pr%C3%B3logo-1" id="ref-pr%C3%B3logo-1">1</a>');
  });

  it("warns about a note that is never called", () => {
    const { diagnostics } = renderMarkdown("# Uno\n\nTexto.\n\n[^x]: Sobra.", book);
    expect(diagnostics).toEqual([
      expect.objectContaining({ message: "the note [^x] is defined but never called" }),
    ]);
  });

  it("leaves footnotes alone without chapters", () => {
    const { html } = renderMarkdown(source);
    expect(html).toContain('<section class="footnotes">');
    expect(html).not.toContain(`class="note-ref"`);
  });
});

describe("diagrams", () => {
  it("marks `mermaid wide` diagrams in any theme", () => {
    const { html, mermaid } = renderMarkdown("```mermaid wide\nflowchart LR\n  A --> B\n```");
    expect(html).toContain('<figure class="mermaid-diagram figure-wide">');
    expect(mermaid).toEqual([expect.objectContaining({ wide: true })]);
  });

  it("takes a numbered caption written as 'Figura: …'", () => {
    const { html } = renderMarkdown(
      "```mermaid\nflowchart LR\n  A --> B\n```\n\nFigura: La escalera.",
      book,
    );
    expect(html).toContain(
      '<figcaption class="caption-numbered">La escalera.</figcaption></figure>',
    );
    expect(html).not.toContain("Figura:");
  });

  it("keeps an escaped 'Figura\\: …' as a paragraph", () => {
    const { html } = renderMarkdown(
      "```mermaid\nflowchart LR\n  A --> B\n```\n\nFigura\\: texto.",
      book,
    );
    expect(html).toContain("<p>Figura: texto.</p>");
    expect(html).not.toContain("<figcaption");
  });

  it("keeps a wide diagram with the heading above it", () => {
    const { html } = renderMarkdown("## Escalera\n\n```mermaid wide\nflowchart LR\n  A --> B\n```");
    expect(html).toMatch(/^<div class="keep-with-heading">\n<h2[^]*figure-wide/);
  });
});
