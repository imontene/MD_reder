/**
 * The choice between drawings of a flowchart (§5.3 of docs/ESPECIFICACION_MERMAID_LAYOUT.md):
 * measures taken on the final SVG in the page, the same for classic and for smart, and the
 * stepped rule calibrated with the author's votes in the blind gallery (§5.4).
 *
 * 1. Hard conditions: print scale at least MIN_SCALE, no overlapping nodes, no edge through a
 *    node that is not one of its ends, every edge touching its two shapes.
 * 2. Among drawings that meet them, the one that prints much larger wins, when its scale is
 *    larger by more than LEGIBILITY_MARGIN (the author's decision, 1-dic-2026);
 * 3. else the one laid out on a clearly tidier grid, when its grid measure is better by more
 *    than GRID_MARGIN (calibrated with the third round, where the author chose the drawing
 *    with the shape they had in mind even when it was less compact);
 * 4. else the more compact one, when it saves more than ECONOMY_MARGIN of the page height;
 * 5. else the better centred one, when its balance is better by more than BALANCE_MARGIN;
 * 6. else the incumbent (classic first), which is the known drawing.
 *
 * The other measures are reported, not used: with the votes so far, weighing them in lowered
 * the agreement with the author.
 */
import type { Page } from "puppeteer-core";
import type { Fit } from "./mermaid-fit.js";

/** Smallest print scale a drawing may have (calibrated: the author chose drawings at 0.54). */
export const MIN_SCALE = 0.5;
/**
 * Difference in print scale above which the larger print wins before any other step: a drawing
 * at 0.55 does not win by being more compact than one at 1.00 (the author, on five of their
 * diagrams, 1-dic-2026). Below it, the other steps decide, as calibrated.
 */
export const LEGIBILITY_MARGIN = 0.3;
/** Difference in the grid measure (distinct centre columns and rows) that counts. */
export const GRID_MARGIN = 0.15;
/** Share of the page height (or of the incumbent's height, without pages) that counts. */
export const ECONOMY_MARGIN = 0.02;
/** Difference in balance that counts. */
export const BALANCE_MARGIN = 0.02;

export interface Measures {
  /** Print scale and printed height (CSS px). */
  scale: number;
  printedHeight: number;
  // Criterion measures: 0 is ideal, negative is worse.
  legibility: number;
  economy: number;
  proportion: number;
  balance: number;
  contact: number;
  exits: number;
  returns: number;
  crossings: number;
  // Form (render/mermaid-score.ts, §5.6 of the specification).
  /** Boxes of one size: rectangles of one width, and of one height in each row. */
  sizes: number;
  /** A grid: few distinct centre columns and rows. */
  grid: number;
  /** Straight edges: edges whose two ends line up across the axis. */
  straight: number;
  // Counts for the hard conditions.
  nodeOverlaps: number;
  edgesThroughBoxes: number;
  looseEnds: number;
}

/**
 * Runs in the page (installed as `mdrMeasureDrawing`): the geometry of one rendered Mermaid
 * flowchart, in its root user space. Nodes are found by their `flowchart-<id>-<n>` ids and
 * edges by their `L_<from>_<to>_<n>` ids, as Mermaid 12 writes them.
 */
export const MEASURE_DRAWING = `(svgText, fitW, fitH) => {
  if (fitH === null) fitH = Infinity;
  const host = document.createElement("div");
  host.style.width = fitW + "px";
  document.body.appendChild(host);
  try {
    host.innerHTML = svgText;
    const svg = host.querySelector("svg");
    const vb = svg.viewBox.baseVal;
    const W = vb.width, H = vb.height;
    const scale = Math.min(1, fitW / W, fitH / H);
    const rootInv = svg.getCTM().inverse();
    const toRoot = (el) => rootInv.multiply(el.getCTM());
    const map = (m, x, y) => { const p = svg.createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform(m); return [q.x, q.y]; };
    const boxOf = (el) => {
      const b = el.getBBox(), m = toRoot(el);
      const c = [map(m, b.x, b.y), map(m, b.x + b.width, b.y), map(m, b.x, b.y + b.height), map(m, b.x + b.width, b.y + b.height)];
      const xs = c.map((p) => p[0]), ys = c.map((p) => p[1]);
      return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    };
    const cx = (b) => (b.x0 + b.x1) / 2, cy = (b) => (b.y0 + b.y1) / 2;
    const inside = (p, b, pad) => p[0] > b.x0 + pad && p[0] < b.x1 - pad && p[1] > b.y0 + pad && p[1] < b.y1 - pad;
    const overlap = (a, b, pad) => a.x0 + pad < b.x1 && b.x0 + pad < a.x1 && a.y0 + pad < b.y1 && b.y0 + pad < a.y1;

    const nodes = new Map();
    for (const g of svg.querySelectorAll("g.node, g.rough-node")) {
      const m = /flowchart-(.+)-\\d+$/.exec(g.id || "");
      if (!m) continue;
      const shapes = [...g.querySelectorAll("rect, polygon, path, circle, ellipse")].filter((s) => !s.closest("foreignObject"));
      nodes.set(m[1], { box: boxOf(g), shapes, rect: !!g.querySelector(":scope > rect.label-container") });
    }
    const ids = [...nodes.keys()];
    const endsOf = (id) => {
      const m = /L_(.+)_\\d+$/.exec(id || "");
      if (!m) return null;
      for (const a of ids) if (m[1].startsWith(a + "_") && nodes.has(m[1].slice(a.length + 1))) return [a, m[1].slice(a.length + 1)];
      return null;
    };
    const edges = [];
    const seen = new Set();
    for (const p of svg.querySelectorAll(".edgePaths path, path.flowchart-link")) {
      if (seen.has(p)) continue;
      seen.add(p);
      const style = getComputedStyle(p);
      if (style.stroke === "none" || parseFloat(style.strokeWidth) === 0 || parseFloat(style.opacity) === 0 || /invisible/.test(p.getAttribute("class") || "")) continue;
      const ends = endsOf(p.id);
      const len = p.getTotalLength();
      if (!len) continue;
      const m = toRoot(p);
      const n = Math.max(2, Math.ceil(len / 5));
      const pts = [];
      for (let i = 0; i <= n; i++) { const q = p.getPointAtLength((len * i) / n); pts.push(map(m, q.x, q.y)); }
      const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
      edges.push({ ends, pts, len: len * Math.hypot(m.a, m.b), arrow: !!p.getAttribute("marker-end"),
        box: { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) } });
    }
    const labels = [...svg.querySelectorAll("g.edgeLabel")].filter((g) => g.textContent.trim()).map(boxOf);

    // Main direction: where edges mostly go, from source centre to target centre.
    let sx = 0, sy = 0, ax = 0, ay = 0;
    for (const e of edges) {
      if (!e.ends) continue;
      const a = nodes.get(e.ends[0]).box, b = nodes.get(e.ends[1]).box;
      sx += cx(b) - cx(a); sy += cy(b) - cy(a); ax += Math.abs(cx(b) - cx(a)); ay += Math.abs(cy(b) - cy(a));
    }
    const vertical = ay >= ax;
    const sign = (vertical ? sy : sx) >= 0 ? 1 : -1;
    const along = (b) => (vertical ? cy(b) : cx(b)) * sign;
    const across = (b) => (vertical ? cx(b) : cy(b));
    const extentAcross = vertical ? W : H;
    const forward = (e) => e.ends && along(nodes.get(e.ends[1]).box) - along(nodes.get(e.ends[0]).box) > 10;
    const backward = (e) => e.ends && along(nodes.get(e.ends[1]).box) - along(nodes.get(e.ends[0]).box) < -10;

    // Balance: each parent centred over the span of its children, and a single root centred.
    const offsets = [];
    for (const [id, n] of nodes) {
      const kids = edges.filter((e) => forward(e) && e.ends[0] === id).map((e) => across(nodes.get(e.ends[1]).box));
      if (!kids.length) continue;
      const mid = (Math.min(...kids) + Math.max(...kids)) / 2;
      offsets.push(Math.abs(across(n.box) - mid) / extentAcross);
    }
    const roots = ids.filter((id) => !edges.some((e) => forward(e) && e.ends[1] === id));
    const rootOffset = roots.length === 1 ? Math.abs(across(nodes.get(roots[0]).box) - (vertical ? vb.x + W / 2 : vb.y + H / 2)) / extentAcross : 0;
    const balance = -((offsets.length ? offsets.reduce((s, v) => s + v, 0) / offsets.length : 0) + rootOffset);

    // Contact: the ends of each edge reach their shape (a gap means an arrow short of the node).
    const touches = (pt, node, radius) => {
      for (const s of node.shapes) {
        if (typeof s.isPointInFill !== "function") continue;
        const inv = toRoot(s).inverse();
        for (let k = 0; k < 12; k++) {
          for (const r of [0, radius / 2, radius]) {
            const [x, y] = map(inv, pt[0] + r * Math.cos((k * Math.PI) / 6), pt[1] + r * Math.sin((k * Math.PI) / 6));
            const q = svg.createSVGPoint(); q.x = x; q.y = y;
            if (s.isPointInFill(q) || s.isPointInStroke(q)) return true;
          }
        }
      }
      return false;
    };
    let looseEnds = 0, endsChecked = 0;
    for (const e of edges) {
      if (!e.ends) continue;
      endsChecked += 2;
      if (!touches(e.pts[0], nodes.get(e.ends[0]), 4)) looseEnds++;
      if (!touches(e.pts[e.pts.length - 1], nodes.get(e.ends[1]), e.arrow ? 11 : 4)) looseEnds++;
    }
    const contact = endsChecked ? -looseEnds / endsChecked : 0;

    // Clean exits: edges leaving a node from the same point, labels touching labels or nodes.
    let shared = 0;
    for (const id of ids) {
      const out = edges.filter((e) => e.ends && e.ends[0] === id);
      for (let i = 0; i < out.length; i++)
        for (let j = i + 1; j < out.length; j++) {
          const a = out[i].pts, b = out[j].pts;
          let same = 0;
          for (let k = 0; k < Math.min(4, a.length, b.length); k++) if (Math.hypot(a[k][0] - b[k][0], a[k][1] - b[k][1]) < 3) same++;
          if (same >= 3) shared++;
        }
    }
    let labelHits = 0;
    labels.forEach((l, i) => {
      if (labels.some((o, j) => j > i && overlap(l, o, 1))) labelHits++;
      if ([...nodes.values()].some((n) => overlap(l, n.box, 2))) labelHits++;
    });
    const exits = edges.length ? -(shared + labelHits) / edges.length : 0;

    // Returns: length drawn against the main direction, over the drawing's diagonal.
    const diag = Math.hypot(W, H);
    const returns = -edges.filter(backward).reduce((s, e) => s + e.len, 0) / diag;

    // Crossings (edge pairs that cross away from their ends) and bends.
    const segX = (p, q, r, s) => {
      const d = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]);
      if (Math.abs(d) < 1e-9) return false;
      const t = ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / d;
      const u = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d;
      return t > 0 && t < 1 && u > 0 && u < 1;
    };
    const nearEnd = (pt, e) => Math.hypot(pt[0] - e.pts[0][0], pt[1] - e.pts[0][1]) < 10 || Math.hypot(pt[0] - e.pts.at(-1)[0], pt[1] - e.pts.at(-1)[1]) < 10;
    let crossPairs = 0;
    for (let i = 0; i < edges.length; i++)
      for (let j = i + 1; j < edges.length; j++) {
        const a = edges[i], b = edges[j];
        // Edges whose extents do not meet cannot cross (a shortcut, the same result).
        if (!overlap(a.box, b.box, -1)) continue;
        let hit = false;
        for (let k = 0; k < a.pts.length - 1 && !hit; k++)
          for (let l = 0; l < b.pts.length - 1 && !hit; l++)
            if (segX(a.pts[k], a.pts[k + 1], b.pts[l], b.pts[l + 1]) && !nearEnd(a.pts[k], a) && !nearEnd(a.pts[k], b)) hit = true;
        if (hit) crossPairs++;
      }
    let bends = 0;
    for (const e of edges) {
      let acc = 0;
      for (let k = 1; k < e.pts.length - 1; k++) {
        const a1 = Math.atan2(e.pts[k][1] - e.pts[k - 1][1], e.pts[k][0] - e.pts[k - 1][0]);
        const a2 = Math.atan2(e.pts[k + 1][1] - e.pts[k][1], e.pts[k + 1][0] - e.pts[k][0]);
        let d = a2 - a1;
        while (d > Math.PI) d -= 2 * Math.PI;
        while (d < -Math.PI) d += 2 * Math.PI;
        acc += Math.abs(d);
        if (acc > Math.PI / 3) { bends++; acc = 0; }
      }
    }
    const crossings = -(crossPairs + 0.25 * (edges.length ? bends / edges.length : 0));

    // Form: boxes of one size, a grid, straight edges.
    const groups = (items, at) => {
      const out = [];
      for (const it of [...items].sort((a, b) => at(a) - at(b))) {
        const last = out[out.length - 1];
        if (last && Math.abs(at(it) - at(last[0])) < 2) last.push(it); else out.push([it]);
      }
      return out;
    };
    const spread = (v) => {
      if (v.length < 2) return 0;
      const mean = v.reduce((s, a) => s + a, 0) / v.length;
      return mean ? Math.sqrt(v.reduce((s, a) => s + (a - mean) ** 2, 0) / v.length) / mean : 0;
    };
    const rects = [...nodes.values()].filter((n) => n.rect).map((n) => n.box);
    const rows = groups(rects, cy).filter((r) => r.length > 1);
    const sizes = -(spread(rects.map((b) => b.x1 - b.x0)) +
      (rows.length ? rows.reduce((s, r) => s + spread(r.map((b) => b.y1 - b.y0)), 0) / rows.length : 0));
    const all = [...nodes.values()].map((n) => n.box);
    const grid = all.length > 1 ? -(groups(all, cx).length + groups(all, cy).length - 2) / (2 * (all.length - 1)) : 0;
    const linked = edges.filter((e) => e.ends);
    const lined = linked.filter((e) => {
      const a = nodes.get(e.ends[0]).box, b = nodes.get(e.ends[1]).box;
      return Math.abs(cx(a) - cx(b)) < 2 || Math.abs(cy(a) - cy(b)) < 2;
    }).length;
    const straight = linked.length ? -(1 - lined / linked.length) : 0;

    // Hard conditions
    const boxes = [...nodes.values()].map((n) => n.box);
    let nodeOverlaps = 0;
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (overlap(boxes[i], boxes[j], 1)) nodeOverlaps++;
    let edgesThroughBoxes = 0;
    for (const e of edges) {
      const others = [...nodes.entries()].filter(([id]) => !e.ends || (id !== e.ends[0] && id !== e.ends[1])).map(([, n]) => n.box).filter((b) => overlap(e.box, b, -1));
      if (e.pts.some((p) => others.some((b) => inside(p, b, 4)))) edgesThroughBoxes++;
    }
    const printedHeight = Math.round(H * scale);
    return {
      scale, printedHeight,
      legibility: Math.log(scale), economy: Number.isFinite(fitH) ? -printedHeight / fitH : 0,
      proportion: Number.isFinite(fitH) ? -Math.abs(Math.log((W / H) / (fitW / fitH))) : 0,
      balance, contact, exits, returns, crossings, sizes, grid, straight,
      nodeOverlaps, edgesThroughBoxes, looseEnds,
    };
  } finally {
    host.remove();
  }
}`;

interface PageGlobals {
  mdrMeasureDrawing(svg: string, width: number, height: number): Measures;
}

/** Measure a drawing in a page where MEASURE_DRAWING is installed (openMermaidPage, smart). */
export async function measureDrawing(page: Page, svg: string, fit: Fit): Promise<Measures> {
  return page.evaluate(
    (svg: string, width: number, height: number) =>
      (globalThis as unknown as PageGlobals).mdrMeasureDrawing(svg, width, height),
    svg,
    fit.width,
    // JSON has no Infinity: a page without height limit travels as null.
    Number.isFinite(fit.height) ? fit.height : (null as unknown as number),
  );
}

/** Why a drawing does not meet the hard conditions, or an empty list when it does. */
export function failures(m: Measures): string[] {
  const out: string[] = [];
  if (m.scale < MIN_SCALE - 1e-9) out.push(`prints at ${m.scale.toFixed(2)}`);
  if (m.nodeOverlaps) out.push(plural(m.nodeOverlaps, "overlapping node pair"));
  if (m.edgesThroughBoxes) out.push(plural(m.edgesThroughBoxes, "edge") + " through a node");
  if (m.looseEnds) out.push(plural(m.looseEnds, "edge end") + " off its node");
  return out;
}

const plural = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : "s"}`;

export interface Verdict {
  /** True when the challenger replaces the incumbent. */
  challenger: boolean;
  /** Why, for --verbose: "more compact", "better centred", "no clear gain"… */
  why: string;
}

/**
 * The stepped rule between the drawing in place (`incumbent`) and another (`challenger`).
 * `pageHeight` is the usable page height; Infinity without pages, where the margin is taken
 * from the incumbent's printed height. Without `grid`, the legibility and grid steps are left
 * out: for a round ring, whose boxes are never in rows and columns and which the author chose
 * even when it printed smaller.
 */
export function compare(
  incumbent: Measures,
  challenger: Measures,
  pageHeight: number,
  { grid = true }: { grid?: boolean } = {},
): Verdict {
  const a = failures(incumbent);
  const b = failures(challenger);
  if (a.length || b.length) {
    if (!b.length) return { challenger: true, why: `the other has ${a.join(", ")}` };
    if (!a.length) return { challenger: false, why: b.join(", ") };
    // Neither meets them: the larger print, as classic does.
    return challenger.scale > incumbent.scale + 1e-9
      ? { challenger: true, why: "prints larger (neither drawing is clean)" }
      : { challenger: false, why: `${b.join(", ")} (and does not print larger)` };
  }
  if (grid && challenger.scale > incumbent.scale + LEGIBILITY_MARGIN)
    return { challenger: true, why: "prints larger" };
  if (grid && incumbent.scale > challenger.scale + LEGIBILITY_MARGIN)
    return { challenger: false, why: "prints smaller" };
  if (grid && challenger.grid > incumbent.grid + GRID_MARGIN)
    return { challenger: true, why: "tidier" };
  if (grid && incumbent.grid > challenger.grid + GRID_MARGIN)
    return { challenger: false, why: "less tidy" };
  const base = Number.isFinite(pageHeight) ? pageHeight : incumbent.printedHeight;
  const margin = ECONOMY_MARGIN * base;
  if (challenger.printedHeight < incumbent.printedHeight - margin)
    return { challenger: true, why: "more compact" };
  if (incumbent.printedHeight < challenger.printedHeight - margin)
    return { challenger: false, why: "less compact" };
  if (challenger.balance > incumbent.balance + BALANCE_MARGIN)
    return { challenger: true, why: "better centred" };
  if (incumbent.balance > challenger.balance + BALANCE_MARGIN)
    return { challenger: false, why: "less centred" };
  return { challenger: false, why: "no clear gain" };
}
