/**
 * The smart layout end to end (step 7.8 of docs/PLAN_MAESTRO.md): the fixture with one diagram
 * per engine, sidecars and the cases that go back to classic, printed to PDF in the themes with
 * the most different Mermaid configurations.
 */
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BrowserPool, convertFile } from "../src/convert.js";
import { browserRequired, fixture, tempDir, testBrowser } from "./helpers.js";

const browser = testBrowser();
const THEMES = ["antigravity", "antigravity-dark", "academic_basic", "tech_magazine"];

/**
 * What --verbose says about each diagram of the fixture, by the line of its fence. The engines
 * draw their boxes with one size where that costs little print (render/mermaid-equal.ts).
 */
const EXPECTED: [number, RegExp][] = [
  [
    9,
    /^Mermaid smart layout: (serpentine \d×\d(, equal boxes)? \((tidier|more compact)\)|kept classic \()/,
  ],
  [22, /^Mermaid smart layout: flywheel \d+(, equal boxes)? \(asked for\)/],
  [35, /^Mermaid smart layout: hub \d\+\d(, equal boxes)? \(asked for\)/],
  [48, /^Mermaid smart layout: bento \d×\d(, equal boxes)? \(asked for\)/],
  [
    62,
    /^Mermaid smart layout: layered \(ELK (TB|LR)\)(, turned from TB)?(, equal boxes)? \(asked for\)/,
  ],
  [79, /^Mermaid smart layout: kept classic \(%% @layout: classic\)/],
  [87, /^Mermaid smart layout: kept classic \(configured by the author\)/],
  // Nested subgraphs go to the bento engine; the criterion may still keep classic.
  [95, /^Mermaid smart layout: (bento \d×\d(, equal boxes)? \(|kept classic \((?!.*nested))/],
];

describe.skipIf(!browser && !browserRequired)("smart layout in the themes", () => {
  it.each(THEMES)("draws every flowchart of the fixture in %s", async (theme) => {
    const browsers = new BrowserPool();
    try {
      const dir = tempDir();
      const result = await convertFile({
        input: fixture("mermaid-smart.md"),
        output: path.join(dir, `smart-${theme}.pdf`),
        format: "pdf",
        config: false,
        browsers,
        overrides: { theme, mermaidLayout: "smart" },
      });
      // No diagram fails or prints too small.
      expect(result.diagnostics).toEqual([]);
      const smart = result.notes.filter((n) => n.message.startsWith("Mermaid smart layout"));
      for (const [line, pattern] of EXPECTED) {
        const note = smart.find((n) => n.line === line);
        expect(note?.message, `line ${line}`).toMatch(pattern);
      }
      // The sequence diagram is not a flowchart: the smart layout leaves it alone.
      expect(smart.map((n) => n.line)).not.toContain(106);
      expect(smart).toHaveLength(EXPECTED.length);
    } finally {
      await browsers.close();
    }
  });
});
