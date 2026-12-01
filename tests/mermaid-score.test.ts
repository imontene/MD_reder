import { describe, expect, it } from "vitest";
import {
  BALANCE_MARGIN,
  compare,
  ECONOMY_MARGIN,
  failures,
  GRID_MARGIN,
  LEGIBILITY_MARGIN,
  MIN_SCALE,
  type Measures,
} from "../src/render/mermaid-score.js";

const PAGE = 949;

/** A clean drawing at scale 1, 400 px high and centred; `over` changes any measure. */
const drawing = (over: Partial<Measures> = {}): Measures => ({
  scale: 1,
  printedHeight: 400,
  legibility: 0,
  economy: -400 / PAGE,
  proportion: 0,
  balance: 0,
  contact: 0,
  exits: 0,
  returns: 0,
  crossings: 0,
  sizes: 0,
  grid: -0.5,
  straight: 0,
  nodeOverlaps: 0,
  edgesThroughBoxes: 0,
  looseEnds: 0,
  ...over,
});

describe("failures", () => {
  it("lists the hard conditions a drawing does not meet", () => {
    expect(failures(drawing())).toEqual([]);
    expect(failures(drawing({ scale: MIN_SCALE }))).toEqual([]);
    expect(
      failures(drawing({ scale: 0.42, nodeOverlaps: 1, edgesThroughBoxes: 2, looseEnds: 3 })),
    ).toEqual([
      "prints at 0.42",
      "1 overlapping node pair",
      "2 edges through a node",
      "3 edge ends off its node",
    ]);
  });
});

describe("compare (the stepped rule, §5.3)", () => {
  const saving = ECONOMY_MARGIN * PAGE;

  it("puts a drawing that meets the hard conditions before one that does not", () => {
    expect(compare(drawing({ looseEnds: 2 }), drawing({ printedHeight: 600 }), PAGE)).toEqual({
      challenger: true,
      why: "the other has 2 edge ends off its node",
    });
    expect(compare(drawing(), drawing({ scale: 0.3, printedHeight: 100 }), PAGE)).toEqual({
      challenger: false,
      why: "prints at 0.30",
    });
  });

  it("takes the larger print when neither meets them", () => {
    const bad = { nodeOverlaps: 1 };
    expect(compare(drawing(bad), drawing({ ...bad, scale: 0.4 }), PAGE).challenger).toBe(false);
    expect(compare(drawing({ ...bad, scale: 0.4 }), drawing(bad), PAGE).challenger).toBe(true);
  });

  it("first takes the one that prints much larger, even when it is less compact", () => {
    const small = drawing({ scale: 1 - LEGIBILITY_MARGIN - 0.05, printedHeight: 200 });
    expect(compare(drawing(), small, PAGE)).toEqual({ challenger: false, why: "prints smaller" });
    expect(compare(small, drawing(), PAGE)).toEqual({ challenger: true, why: "prints larger" });
    // Not for a round ring, which the author chose even when it printed smaller.
    expect(compare(drawing(), small, PAGE, { grid: false }).why).toBe("more compact");
  });

  it("then takes the one on a clearly tidier grid, even when it is less compact", () => {
    const tidy = drawing({ grid: -0.5 + GRID_MARGIN + 0.01, printedHeight: 700 });
    expect(compare(drawing(), tidy, PAGE)).toEqual({ challenger: true, why: "tidier" });
    expect(compare(tidy, drawing(), PAGE)).toEqual({ challenger: false, why: "less tidy" });
    // Within the margin, the other steps decide.
    const close = drawing({ grid: -0.5 + GRID_MARGIN - 0.01, printedHeight: 700 });
    expect(compare(drawing(), close, PAGE).why).toBe("less compact");
    // A round ring is left out of the grid step.
    expect(compare(drawing(), tidy, PAGE, { grid: false }).why).toBe("less compact");
  });

  it("then takes the more compact one, by more than the margin of the page", () => {
    expect(compare(drawing(), drawing({ printedHeight: 400 - saving - 1 }), PAGE)).toEqual({
      challenger: true,
      why: "more compact",
    });
    expect(compare(drawing(), drawing({ printedHeight: 400 - saving + 1 }), PAGE).why).toBe(
      "no clear gain",
    );
    expect(compare(drawing(), drawing({ printedHeight: 400 + saving + 1 }), PAGE).why).toBe(
      "less compact",
    );
    // Somewhat smaller text does not matter: the author chose such drawings.
    expect(compare(drawing(), drawing({ scale: 0.75, printedHeight: 200 }), PAGE).challenger).toBe(
      true,
    );
  });

  it("then the better centred one", () => {
    expect(compare(drawing({ balance: -0.3 }), drawing(), PAGE)).toEqual({
      challenger: true,
      why: "better centred",
    });
    expect(compare(drawing(), drawing({ balance: -BALANCE_MARGIN - 0.01 }), PAGE).why).toBe(
      "less centred",
    );
    expect(compare(drawing(), drawing({ balance: -BALANCE_MARGIN + 0.01 }), PAGE)).toEqual({
      challenger: false,
      why: "no clear gain",
    });
  });

  it("without pages, measures the margin on the incumbent's height", () => {
    const incumbent = drawing({ printedHeight: 1000 });
    expect(compare(incumbent, drawing({ printedHeight: 985 }), Infinity).challenger).toBe(false);
    expect(compare(incumbent, drawing({ printedHeight: 975 }), Infinity).challenger).toBe(true);
  });
});
