/**
 * Subgraphs that read as one block, in the smart layout (docs/ESPECIFICACION_MERMAID_LAYOUT.md,
 * §5.7): sibling subgraphs side by side get one top and one bottom, and sibling subgraphs
 * stacked one over another get one left and one right edge. The author asked for it on the
 * subgraphs of several real diagrams, in two rounds of the blind gallery.
 *
 * Mermaid sizes each subgraph to its own nodes, so this grows the frames after it has drawn
 * them: a frame only grows into room that holds nothing else (no other node, frame, edge label
 * or edge that does not reach into it) and stays inside the frame that holds it. Siblings that
 * cannot all grow are left as they are.
 */

/**
 * Runs in Mermaid's page (as source text, installed as `mdrEqualFrames`, before FILL_PROBE):
 * takes a rendered flowchart SVG and returns it with its subgraph frames grown, or as it was.
 */
export const EQUAL_FRAMES = `(svgText) => {
  const host = document.createElement("div");
  document.body.appendChild(host);
  try {
    host.innerHTML = svgText;
    const svg = host.querySelector("svg");
    if (!svg || !(svg.getAttribute("aria-roledescription") || "").startsWith("flowchart")) return svgText;
    const rootInv = svg.getCTM().inverse();
    const boxOf = (el) => {
      const b = el.getBBox(), m = rootInv.multiply(el.getCTM());
      const p = (x, y) => { const q = svg.createSVGPoint(); q.x = x; q.y = y; return q.matrixTransform(m); };
      const a = p(b.x, b.y), c = p(b.x + b.width, b.y + b.height);
      return { x0: Math.min(a.x, c.x), x1: Math.max(a.x, c.x), y0: Math.min(a.y, c.y), y1: Math.max(a.y, c.y) };
    };
    const frames = [];
    for (const g of svg.querySelectorAll("g.cluster")) {
      const rect = g.querySelector(":scope > rect");
      if (rect) frames.push({ g, rect, box: boxOf(rect) });
    }
    if (frames.length < 2) return svgText;
    const contains = (o, i, pad) => i.x0 >= o.x0 - pad && i.x1 <= o.x1 + pad && i.y0 >= o.y0 - pad && i.y1 <= o.y1 + pad;
    const cut = (p, q, pad) => p.x0 + pad < q.x1 && q.x0 + pad < p.x1 && p.y0 + pad < q.y1 && q.y0 + pad < p.y1;
    const area = (b) => (b.x1 - b.x0) * (b.y1 - b.y0);
    // The frame that holds each frame: the smallest that contains it.
    for (const f of frames) {
      const holders = frames.filter((o) => o !== f && area(o) > area(f) && contains(o.box, f.box, 0.5));
      f.parent = holders.sort((a, b) => area(a.box) - area(b.box))[0];
    }
    const nodes = [...svg.querySelectorAll("g.node")].map(boxOf);
    const labels = [...svg.querySelectorAll("g.edgeLabel")].filter((g) => g.textContent.trim()).map(boxOf);
    const edges = [...svg.querySelectorAll(".edgePaths path, path.flowchart-link")].map((p) => {
      const len = p.getTotalLength ? p.getTotalLength() : 0;
      const m = rootInv.multiply(p.getCTM());
      const pts = [];
      for (let i = 0, n = Math.max(2, Math.ceil(len / 5)); len && i <= n; i++) {
        const q = p.getPointAtLength((len * i) / n).matrixTransform(m);
        pts.push(q);
      }
      return pts;
    }).filter((pts) => pts.length);
    const inside = (pt, b) => pt.x > b.x0 && pt.x < b.x1 && pt.y > b.y0 && pt.y < b.y1;
    const related = (f) => (f2) => f2 === f || contains(f.box, f2.box, 0.5) || contains(f2.box, f.box, 0.5);

    /** True when the frame can take the new box: the room it gains holds nothing else. */
    const fits = (f, next) => {
      if (f.parent && !contains(f.parent.box, next, -4)) return false;
      const old = f.box;
      const strips = [
        { x0: next.x0, x1: next.x1, y0: next.y0, y1: old.y0 },
        { x0: next.x0, x1: next.x1, y0: old.y1, y1: next.y1 },
        { x0: next.x0, x1: old.x0, y0: next.y0, y1: next.y1 },
        { x0: old.x1, x1: next.x1, y0: next.y0, y1: next.y1 },
      ].filter((s) => s.x1 - s.x0 > 0.5 && s.y1 - s.y0 > 0.5);
      for (const s of strips) {
        if (frames.some((o) => !related(f)(o) && cut(s, o.box, 1))) return false;
        if (nodes.some((n) => !contains(old, n, 0.5) && cut(s, n, 1))) return false;
        if (labels.some((l) => !contains(old, l, 0.5) && cut(s, l, 1))) return false;
        // An edge may cross the new room only on its way into or out of the frame.
        for (const pts of edges) {
          const reaches = pts.some((pt) => inside(pt, old));
          if (!reaches && pts.some((pt) => inside(pt, s))) return false;
        }
      }
      return true;
    };

    /** Groups of siblings that share a band: side by side (rows) or one over another (columns). */
    const bands = (overlapOf, apart) => {
      const groups = [];
      for (const f of frames) {
        const mates = frames.filter((o) => o !== f && o.parent === f.parent && overlapOf(f.box, o.box) > 0.5 && apart(f.box, o.box));
        if (!mates.length) continue;
        const join = groups.filter((gr) => gr.some((o) => o === f || mates.includes(o)));
        const merged = [...new Set([f, ...mates, ...join.flat()])];
        for (const gr of join) groups.splice(groups.indexOf(gr), 1);
        groups.push(merged);
      }
      return groups;
    };
    const share = (a0, a1, b0, b1) => (Math.min(a1, b1) - Math.max(a0, b0)) / Math.min(a1 - a0, b1 - b0);
    const rows = bands((p, q) => share(p.y0, p.y1, q.y0, q.y1), (p, q) => p.x1 <= q.x0 || q.x1 <= p.x0);
    const columns = bands((p, q) => share(p.x0, p.x1, q.x0, q.x1), (p, q) => p.y1 <= q.y0 || q.y1 <= p.y0);

    let changed = false;
    const grow = (group, along) => {
      const lo = Math.min(...group.map((f) => f.box[along + "0"]));
      const hi = Math.max(...group.map((f) => f.box[along + "1"]));
      const next = group.map((f) => ({ ...f.box, [along + "0"]: lo, [along + "1"]: hi }));
      if (!group.every((f, i) => fits(f, next[i]))) return;
      group.forEach((f, i) => {
        const d0 = next[i][along + "0"] - f.box[along + "0"];
        const d1 = next[i][along + "1"] - f.box[along + "1"];
        if (Math.abs(d0) < 0.5 && Math.abs(d1) < 0.5) return;
        const [pos, size] = along === "y" ? ["y", "height"] : ["x", "width"];
        f.rect.setAttribute(pos, String(Number(f.rect.getAttribute(pos)) + d0));
        f.rect.setAttribute(size, String(Number(f.rect.getAttribute(size)) + d1 - d0));
        // The title stays at the top, centred.
        const label = f.g.querySelector(":scope > .cluster-label");
        const t = label && /translate\\(\\s*(-?[\\d.]+)[\\s,]+(-?[\\d.]+)\\s*\\)/.exec(label.getAttribute("transform") || "");
        if (t) {
          const x = Number(t[1]) + (along === "x" ? (d0 + d1) / 2 : 0);
          const y = Number(t[2]) + (along === "y" ? d0 : 0);
          label.setAttribute("transform", "translate(" + x + ", " + y + ")");
        }
        f.box = next[i];
        changed = true;
      });
    };
    for (const group of rows) grow(group, "y");
    for (const group of columns) grow(group, "x");
    return changed ? svg.outerHTML : svgText;
  } finally {
    host.remove();
  }
}`;
