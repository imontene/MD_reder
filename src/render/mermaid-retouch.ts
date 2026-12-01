/**
 * Touches to a flowchart Mermaid has drawn, in the smart layout (docs/ESPECIFICACION_MERMAID_
 * LAYOUT.md, §5.8), asked for by the author in the blind galleries. Both run in Mermaid's page
 * (as source text, before EQUAL_FRAMES and FILL_PROBE) and return the SVG unchanged when there
 * is nothing to do.
 *
 * - READING_ORDER: boxes and subgraphs that no edge joins to anything outside them take the
 *   places they already have in the order they are written, read top to bottom and left to
 *   right. Mermaid's layout places such islands in an order of its own.
 * - SMALL_SIGNS: a circle that holds a short sign ("+", "×") as small as its sign. Mermaid 12
 *   gives every label at least 120 px, so a "+" got a circle 186 px across; the edges that
 *   reach it are drawn on to its new border.
 * - CLEAR_LABELS: an edge label that covers a node, a label or an arrow's tip slides along its
 *   edge to a free place.
 */

/** Shared in both page functions: geometry in the SVG's root user space. */
const GEOMETRY = `
    const rootInv = svg.getCTM().inverse();
    const toRoot = (el) => rootInv.multiply(el.getCTM());
    const boxOf = (el) => {
      const b = el.getBBox(), m = toRoot(el);
      const p = (x, y) => { const q = svg.createSVGPoint(); q.x = x; q.y = y; return q.matrixTransform(m); };
      const a = p(b.x, b.y), c = p(b.x + b.width, b.y + b.height);
      return { x0: Math.min(a.x, c.x), x1: Math.max(a.x, c.x), y0: Math.min(a.y, c.y), y1: Math.max(a.y, c.y) };
    };
    const inBox = (pt, b, pad) => pt.x >= b.x0 - pad && pt.x <= b.x1 + pad && pt.y >= b.y0 - pad && pt.y <= b.y1 + pad;
    const paths = [...svg.querySelectorAll(".edgePaths path, path.flowchart-link")].filter((p) => p.getTotalLength && p.getTotalLength() > 0);
    const endsOf = (p) => {
      const m = toRoot(p), len = p.getTotalLength();
      return [p.getPointAtLength(0).matrixTransform(m), p.getPointAtLength(len).matrixTransform(m)];
    };`;

export const READING_ORDER = `(svgText) => {
  const host = document.createElement("div");
  document.body.appendChild(host);
  try {
    host.innerHTML = svgText;
    const svg = host.querySelector("svg");
    if (!svg || !(svg.getAttribute("aria-roledescription") || "").startsWith("flowchart")) return svgText;
    ${GEOMETRY}
    const nodes = [];
    for (const g of svg.querySelectorAll("g.node")) {
      const m = /flowchart-(.+)-(\\d+)$/.exec(g.id || "");
      if (m) nodes.push({ el: g, index: Number(m[2]), box: boxOf(g), node: true });
    }
    const clusters = [];
    for (const g of svg.querySelectorAll("g.cluster")) {
      const rect = g.querySelector(":scope > rect");
      if (rect) clusters.push({ el: g, box: boxOf(rect), node: false });
    }
    if (nodes.length + clusters.length < 2) return svgText;
    const contains = (o, i) => i.x0 >= o.x0 - 0.5 && i.x1 <= o.x1 + 0.5 && i.y0 >= o.y0 - 0.5 && i.y1 <= o.y1 + 0.5;
    const area = (b) => (b.x1 - b.x0) * (b.y1 - b.y0);
    const ends = paths.map(endsOf);
    const labels = [...svg.querySelectorAll("g.edgeLabel")].map((el) => ({ el, box: boxOf(el) }));
    for (const c of clusters) {
      const inside = nodes.filter((n) => contains(c.box, n.box));
      c.index = inside.length ? Math.min(...inside.map((n) => n.index)) : Infinity;
    }
    // Islands: no edge reaches a node; no edge crosses a subgraph's border.
    const lone = nodes.filter((n) => !ends.some(([a, b]) => inBox(a, n.box, 12) || inBox(b, n.box, 12)));
    const shut = clusters.filter((c) => !ends.some(([a, b]) => inBox(a, c.box, 4) !== inBox(b, c.box, 4)));
    const units = [...lone, ...shut];
    const parentOf = (u) =>
      clusters.filter((c) => c !== u && area(c.box) > area(u.box) && contains(c.box, u.box))
        .sort((a, b) => area(a.box) - area(b.box))[0];
    const groups = new Map();
    for (const u of units) {
      const p = parentOf(u) || null;
      if (!groups.has(p)) groups.set(p, []);
      groups.get(p).push(u);
    }
    const cx = (b) => (b.x0 + b.x1) / 2, cy = (b) => (b.y0 + b.y1) / 2;
    const reading = (a, b) => (Math.abs(cy(a.box) - cy(b.box)) < 2 ? cx(a.box) - cx(b.box) : cy(a.box) - cy(b.box));
    const shift = (el, dx, dy) => {
      const t = el.getAttribute("transform") || "";
      const m = /^\\s*translate\\(\\s*(-?[\\d.e+-]+)[\\s,]+(-?[\\d.e+-]+)\\s*\\)(.*)$/.exec(t);
      el.setAttribute("transform", m ? "translate(" + (Number(m[1]) + dx) + ", " + (Number(m[2]) + dy) + ")" + m[3] : "translate(" + dx + ", " + dy + ") " + t);
    };
    // What moves with a unit: a node; or a subgraph with everything inside it.
    const cargo = (u) => u.node ? [u.el] : [
      u.el,
      ...nodes.filter((n) => contains(u.box, n.box)).map((n) => n.el),
      ...clusters.filter((c) => c !== u && contains(u.box, c.box)).map((c) => c.el),
      ...paths.filter((p, i) => ends[i].every((pt) => inBox(pt, u.box, 0.5))),
      ...labels.filter((l) => contains(u.box, l.box)).map((l) => l.el),
    ];
    let changed = false;
    for (const group of groups.values()) {
      if (group.length < 2) continue;
      const now = [...group].sort(reading);
      const want = [...group].sort((a, b) => a.index - b.index);
      if (now.every((u, i) => u === want[i])) continue;
      const same = (f) => group.every((u) => Math.abs(f(u.box) - f(group[0].box)) < 2);
      const size = (b) => [b.x1 - b.x0, b.y1 - b.y0];
      const target = new Map();
      if (same(cy) || same(cx)) {
        // A row (or a column): the same gaps, the units in the order wanted.
        const row = same(cy);
        const lo = row ? (b) => b.x0 : (b) => b.y0;
        const len = row ? (b) => b.x1 - b.x0 : (b) => b.y1 - b.y0;
        const gaps = now.slice(1).map((u, i) => lo(u.box) - (lo(now[i].box) + len(now[i].box)));
        let at = lo(now[0].box);
        want.forEach((u, i) => {
          target.set(u, row ? [at - u.box.x0, 0] : [0, at - u.box.y0]);
          at += len(u.box) + (gaps[i] ?? 0);
        });
      } else if (group.every((u) => size(u.box).every((v, k) => Math.abs(v - size(group[0].box)[k]) < 1))) {
        // A grid of equal units: each takes the place of the one it replaces in reading order.
        want.forEach((u, i) => target.set(u, [cx(now[i].box) - cx(u.box), cy(now[i].box) - cy(u.box)]));
      } else continue;
      const moves = [...target].map(([u, [dx, dy]]) => [cargo(u), dx, dy]);
      for (const [els, dx, dy] of moves) {
        if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) continue;
        for (const el of els) shift(el, dx, dy);
        changed = true;
      }
    }
    return changed ? svg.outerHTML : svgText;
  } finally {
    host.remove();
  }
}`;

/** Least radius of a small sign's circle, in px. */
const SIGN_RADIUS = 20;

export const SMALL_SIGNS = `(svgText) => {
  const host = document.createElement("div");
  document.body.appendChild(host);
  try {
    host.innerHTML = svgText;
    const svg = host.querySelector("svg");
    if (!svg || !(svg.getAttribute("aria-roledescription") || "").startsWith("flowchart")) return svgText;
    ${GEOMETRY}
    let changed = false;
    for (const g of svg.querySelectorAll("g.node")) {
      const circle = g.querySelector(":scope > circle.label-container");
      const fo = g.querySelector(":scope > g.label foreignObject");
      const text = (fo && fo.textContent || "").trim();
      if (!circle || !fo || !text || [...text].length > 3) continue;
      // The sign's own glyphs (the label's box is at least 120 px wide).
      const walker = document.createTreeWalker(fo, NodeFilter.SHOW_TEXT);
      let glyphs = walker.nextNode();
      while (glyphs && !glyphs.textContent.trim()) glyphs = walker.nextNode();
      if (!glyphs) continue;
      const range = document.createRange();
      range.selectNodeContents(glyphs);
      const scale = fo.getBoundingClientRect().width / (Number(fo.getAttribute("width")) || 1);
      if (!scale) continue;
      const r = range.getBoundingClientRect();
      const oldR = Number(circle.getAttribute("r"));
      const newR = Math.max(${SIGN_RADIUS}, Math.hypot(r.width / scale, r.height / scale) / 2 + 10);
      if (!(newR < oldR - 2)) continue;
      const m = toRoot(g);
      const c = svg.createSVGPoint().matrixTransform(m);
      circle.setAttribute("r", String(newR));
      // The label as wide as the sign, so that its background covers no edge.
      const w = Math.ceil(r.width / scale) + 2;
      const div = fo.firstElementChild;
      const label = fo.parentElement;
      const t = /translate\\(\\s*(-?[\\d.]+)[\\s,]+(-?[\\d.]+)\\s*\\)/.exec(label.getAttribute("transform") || "");
      fo.setAttribute("width", String(w));
      if (div && div.style) { div.style.width = w + "px"; div.style.minWidth = "0"; }
      if (t) label.setAttribute("transform", "translate(" + -w / 2 + ", " + t[2] + ")");
      // Edges that reach the old border go on to the new one, the same way in.
      for (const p of paths) {
        const [a, b] = endsOf(p);
        const local = toRoot(p).inverse();
        const to = (pt) => {
          const d = Math.hypot(pt.x - c.x, pt.y - c.y);
          if (Math.abs(d - oldR) > 14 || d === 0) return null;
          const k = (newR + d - oldR) / d;
          const q = svg.createSVGPoint(); q.x = c.x + (pt.x - c.x) * k; q.y = c.y + (pt.y - c.y) * k;
          return q.matrixTransform(local);
        };
        const [na, nb] = [to(a), to(b)];
        let d = p.getAttribute("d") || "";
        if (nb) d = d + "L" + nb.x + "," + nb.y;
        if (na) d = d.replace(/^\\s*M/, "M" + na.x + "," + na.y + "L");
        if (!na && !nb) continue;
        p.setAttribute("d", d);
        // Mermaid leaves the arrowhead's room with a dash pattern as long as the path.
        const dash = /stroke-dasharray:\\s*0\\s+0\\s+[\\d.]+\\s+([\\d.]+)/.exec(p.getAttribute("style") || "");
        if (dash)
          p.setAttribute("style", (p.getAttribute("style") || "").replace(dash[0],
            "stroke-dasharray: 0 0 " + (p.getTotalLength() - Number(dash[1])) + " " + dash[1]));
        changed = true;
      }
      changed = true;
    }
    return changed ? svg.outerHTML : svgText;
  } finally {
    host.remove();
  }
}`;

/**
 * Runs in Mermaid's page, like the two above: an edge label that covers a node, another label or
 * the tip of an arrow slides along its own edge to the free place nearest its middle (the
 * layered engine may give a long label more lines than it was laid out with). It stays where it
 * was when no place along its edge is free.
 */
export const CLEAR_LABELS = `(svgText) => {
  const host = document.createElement("div");
  document.body.appendChild(host);
  try {
    host.innerHTML = svgText;
    const svg = host.querySelector("svg");
    if (!svg || !(svg.getAttribute("aria-roledescription") || "").startsWith("flowchart")) return svgText;
    ${GEOMETRY}
    const cut = (p, q, pad) => p.x0 + pad < q.x1 && q.x0 + pad < p.x1 && p.y0 + pad < q.y1 && q.y0 + pad < p.y1;
    const nodes = [...svg.querySelectorAll("g.node")].map(boxOf);
    const tips = paths.map((p) => endsOf(p)[1]);
    const labels = [...svg.querySelectorAll("g.edgeLabel")]
      .filter((g) => g.textContent.trim())
      .map((g) => ({ g, box: boxOf(g), id: (g.querySelector("[data-id]") || {}).getAttribute?.("data-id") }));
    const blocked = (b, self) =>
      nodes.some((n) => cut(b, n, 2)) ||
      labels.some((o) => o !== self && cut(b, o.box, 1)) ||
      tips.some((t) => inBox(t, b, 2));
    let changed = false;
    for (const l of labels) {
      if (!l.id || !blocked(l.box, l)) continue;
      const path = paths.find((p) => p.getAttribute("data-id") === l.id);
      if (!path) continue;
      const len = path.getTotalLength(), m = toRoot(path);
      const w = l.box.x1 - l.box.x0, h = l.box.y1 - l.box.y0;
      const c0 = { x: (l.box.x0 + l.box.x1) / 2, y: (l.box.y0 + l.box.y1) / 2 };
      // Places along the edge, nearest its middle first: on the edge, or just beside it,
      // within the drawing.
      const vb = svg.viewBox.baseVal;
      const within = (b) => !vb || !vb.width ||
        (b.x0 >= vb.x && b.x1 <= vb.x + vb.width && b.y0 >= vb.y && b.y1 <= vb.y + vb.height);
      const offsets = [[0, 0], [0, -(h / 2 + 6)], [0, h / 2 + 6], [-(w / 2 + 6), 0], [w / 2 + 6, 0]];
      let best = null;
      for (let k = 0; k <= 45 && !best; k++) {
        const t = 0.5 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.02;
        if (t <= 0.04 || t >= 0.96) continue;
        const pt = path.getPointAtLength(len * t).matrixTransform(m);
        for (const [ox, oy] of offsets) {
          const x = pt.x + ox, y = pt.y + oy;
          const b = { x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2 };
          if (within(b) && !blocked(b, l)) { best = { x, y, b }; break; }
        }
      }
      if (!best) continue;
      const tr = /translate\\(\\s*(-?[\\d.e+-]+)[\\s,]+(-?[\\d.e+-]+)\\s*\\)/.exec(l.g.getAttribute("transform") || "");
      if (!tr) continue;
      l.g.setAttribute("transform", "translate(" + (Number(tr[1]) + best.x - c0.x) + ", " + (Number(tr[2]) + best.y - c0.y) + ")");
      l.box = best.b;
      changed = true;
    }
    return changed ? svg.outerHTML : svgText;
  } finally {
    host.remove();
  }
}`;
