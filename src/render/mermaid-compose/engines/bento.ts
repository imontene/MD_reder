/**
 * The bento engine (§5.1 of docs/ESPECIFICACION_MERMAID_LAYOUT.md): subgraphs laid out as the
 * cells of a grid.
 *
 * - Inside each top-level subgraph, its nodes are laid out in layers along the subgraph's own
 *   direction (or the diagram's), under the title and its header band.
 * - Each subgraph, and each node outside any subgraph, is a cell. Cells joined by edges follow
 *   the diagram's direction, in layers; cells with no edges between them are spread over the
 *   grid that prints largest, then shortest (an all-in-one-row layout shrinks them).
 * - Subgraphs in a column share the widest one's width; subgraphs in a row share the tallest
 *   one's height: the bento look.
 * - Edges between cells run through the gaps between rows (or columns); Mermaid clips an edge
 *   that ends on a subgraph against its border.
 *
 * A subgraph nested in another is laid out inside it as one more box among its nodes, its own
 * content laid out the same way (at any depth); an edge to a nested subgraph ends on its border.
 */
import { SUBGRAPH_TITLE_MARGIN } from "../../mermaid-style.js";
import type {
  LayoutPlan,
  MeasuredCluster,
  MeasuredEdge,
  MeasuredGraph,
  PlannedEdge,
  Point,
} from "../types.js";
import { toBorder } from "./layered.js";
import { backEdges, direction, horizontal, layered, type Box, type Room } from "./provisional.js";

/** Space between a subgraph's border and its nodes. */
export const BENTO_PAD = 16;
/** Gap between cells across the flow. */
export const BENTO_GAP = 32;
/** Gap between cells along the flow (edges and their labels go through it). */
export const BENTO_GAP_ALONG = 56;

/** A subgraph laid out inside: its size, and where everything in it goes. */
interface Content {
  w: number;
  h: number;
  contentW: number;
  contentH: number;
  order: number;
  /** Centres of every node and nested subgraph inside, relative to the content's centre. */
  at: Map<string, Point>;
  /** Sizes of the nested subgraphs inside. */
  sizes: Map<string, { w: number; h: number }>;
}

interface Cell {
  id: string;
  cluster?: MeasuredCluster;
  /** Centres of every node and nested subgraph inside, relative to the content's centre. */
  members: Map<string, Point>;
  /** Sizes of the nested subgraphs inside. */
  sizes: Map<string, { w: number; h: number }>;
  contentW: number;
  contentH: number;
  w: number;
  h: number;
  order: number;
  row: number;
  col: number;
  x: number;
  y: number;
}

const titleBlock = (c: MeasuredCluster) =>
  c.titleHeight + SUBGRAPH_TITLE_MARGIN.top + SUBGRAPH_TITLE_MARGIN.bottom;

export function planBento(
  g: MeasuredGraph,
  room: Room,
  labelShift: number,
): LayoutPlan | { fallback: string } {
  if (!g.clusters.length) return { fallback: "no subgraphs" };
  const root = direction(g.direction);
  const visible = g.edges.filter((e) => e.pattern !== "invisible");
  const node = new Map(g.nodes.map((n) => [n.id, n]));
  const clusterById = new Map(g.clusters.map((c) => [c.id, c]));
  const parentOf = (id: string) => node.get(id)?.parentId ?? clusterById.get(id)?.parentId;
  /** What `cid` holds of `id`: itself, or the subgraph inside `cid` it is in. */
  const memberOf = (id: string, cid: string): string | undefined => {
    let cur = id;
    for (let p = parentOf(cur), guard = 0; p && guard < 64; cur = p, p = parentOf(cur), guard++)
      if (p === cid) return cur;
    return undefined;
  };
  /** Where a subgraph's content is centred, below its title band, in a box of height h. */
  const contentCentre = (c: MeasuredCluster, top: number, h: number) => {
    const band = titleBlock(c) + BENTO_PAD;
    return top + band + (h - band - BENTO_PAD) / 2;
  };

  /** A subgraph laid out inside, its nested subgraphs first. */
  const layOut = (c: MeasuredCluster): Content => {
    const children = g.clusters
      .filter((k) => k.parentId === c.id)
      .map((k) => ({ k, in: layOut(k) }));
    const boxes: Box[] = [
      ...g.nodes
        .filter((n) => n.parentId === c.id)
        .map((n) => ({ id: n.id, x: 0, y: 0, w: n.width, h: n.height, order: n.order })),
      ...children.map(({ k, in: inner }) => ({
        id: k.id,
        x: 0,
        y: 0,
        w: inner.w,
        h: inner.h,
        order: inner.order,
      })),
    ];
    // Mermaid lists subgraphs last to first: in the order of their first node instead.
    boxes.sort((x, y) => x.order - y.order);
    const ids = new Set(boxes.map((b) => b.id));
    const inner = visible
      .map((e) => ({ ...e, from: memberOf(e.from, c.id) ?? "", to: memberOf(e.to, c.id) ?? "" }))
      .filter((e) => ids.has(e.from) && ids.has(e.to) && e.from !== e.to);
    const back = backEdges(boxes, inner);
    layered(
      boxes,
      inner.filter((e) => !back.has(e)),
      new Map(boxes.map((b) => [b.id, b])),
      direction(c.dir ?? g.direction),
      inner,
    );
    const left = Math.min(0, ...boxes.map((b) => b.x - b.w / 2));
    const right = Math.max(0, ...boxes.map((b) => b.x + b.w / 2));
    const top = Math.min(0, ...boxes.map((b) => b.y - b.h / 2));
    const bottom = Math.max(0, ...boxes.map((b) => b.y + b.h / 2));
    const [cx, cy] = [(left + right) / 2, (top + bottom) / 2];
    const contentW = boxes.length ? right - left : 0;
    const contentH = boxes.length ? bottom - top : 0;
    const at = new Map<string, Point>();
    const sizes = new Map<string, { w: number; h: number }>();
    for (const b of boxes) {
      const rel = { x: b.x - cx, y: b.y - cy };
      at.set(b.id, rel);
      const child = children.find((x) => x.k.id === b.id);
      if (!child) continue;
      sizes.set(b.id, { w: b.w, h: b.h });
      const y = contentCentre(child.k, rel.y - b.h / 2, b.h);
      for (const [id, p] of child.in.at) at.set(id, { x: rel.x + p.x, y: y + p.y });
      for (const [id, size] of child.in.sizes) sizes.set(id, size);
    }
    return {
      w: Math.max(contentW, c.titleWidth) + 2 * BENTO_PAD,
      h: titleBlock(c) + contentH + 2 * BENTO_PAD,
      contentW,
      contentH,
      // Mermaid lists subgraphs last to first: order them by their first node instead.
      order: boxes.length ? Math.min(...boxes.map((b) => b.order)) : c.order,
      at,
      sizes,
    };
  };

  // Cells: each subgraph with its nodes laid out inside it, and each node outside any subgraph.
  const cells: Cell[] = [];
  const cellOf = new Map<string, Cell>();
  for (const c of g.clusters.filter((k) => !k.parentId)) {
    const content = layOut(c);
    const cell: Cell = {
      id: c.id,
      cluster: c,
      members: content.at,
      sizes: content.sizes,
      contentW: content.contentW,
      contentH: content.contentH,
      w: content.w,
      h: content.h,
      order: content.order,
      row: 0,
      col: 0,
      x: 0,
      y: 0,
    };
    cells.push(cell);
    cellOf.set(c.id, cell);
    for (const id of content.at.keys()) cellOf.set(id, cell);
  }
  for (const n of g.nodes.filter((n) => !n.parentId)) {
    const cell: Cell = {
      id: n.id,
      members: new Map(),
      sizes: new Map(),
      contentW: n.width,
      contentH: n.height,
      w: n.width,
      h: n.height,
      order: n.order,
      row: 0,
      col: 0,
      x: 0,
      y: 0,
    };
    cells.push(cell);
    cellOf.set(n.id, cell);
  }
  cells.sort((a, b) => a.order - b.order);

  // Edges between cells
  const between = visible
    .map((e) => ({ e, from: cellOf.get(e.from)!, to: cellOf.get(e.to)! }))
    .filter((x) => x.from && x.to && x.from !== x.to);
  const across = horizontal(root);
  const labelRoom = Math.max(0, ...between.map((x) => (across ? x.e.labelWidth : x.e.labelHeight)));
  const gapAlong = Math.max(BENTO_GAP_ALONG, labelRoom + 32);
  const [gapX, gapY] = across ? [gapAlong, BENTO_GAP] : [BENTO_GAP, gapAlong];

  let rows: number;
  let cols: number;
  if (!between.length) {
    // No edges between cells: the grid that prints largest, then shortest.
    let best: { cols: number; scale: number; printed: number } | undefined;
    for (let c = 1; c <= cells.length; c++) {
      cells.forEach((cell, i) => ((cell.row = Math.floor(i / c)), (cell.col = i % c)));
      const { width, height } = gridSize(cells, gapX, gapY);
      const scale = Math.min(1, room.width / width, room.height / height);
      const printed = height * scale;
      if (
        !best ||
        scale > best.scale + 1e-9 ||
        (scale > best.scale - 1e-9 && printed < best.printed)
      )
        best = { cols: c, scale, printed };
    }
    cols = best!.cols;
    rows = Math.ceil(cells.length / cols);
    cells.forEach((cell, i) => ((cell.row = Math.floor(i / cols)), (cell.col = i % cols)));
  } else {
    // Cells in layers along the flow, by longest path over the edges between them.
    const cellBoxes: Box[] = cells.map((c) => ({
      id: c.id,
      x: 0,
      y: 0,
      w: c.w,
      h: c.h,
      order: c.order,
    }));
    const cellEdges: MeasuredEdge[] = between.map((x) => ({
      ...x.e,
      from: x.from.id,
      to: x.to.id,
    }));
    const back = backEdges(cellBoxes, cellEdges);
    const layer = new Map(cells.map((c) => [c.id, 0]));
    for (let i = 0; i < cells.length; i++)
      for (const e of cellEdges.filter((e) => !back.has(e)))
        layer.set(e.to, Math.max(layer.get(e.to)!, layer.get(e.from)! + 1));
    const slots = new Map<number, number>();
    for (const c of cells) {
      const l = layer.get(c.id)!;
      const k = slots.get(l) ?? 0;
      slots.set(l, k + 1);
      if (across) [c.col, c.row] = [l, k];
      else [c.row, c.col] = [l, k];
    }
    rows = Math.max(...cells.map((c) => c.row)) + 1;
    cols = Math.max(...cells.map((c) => c.col)) + 1;
    if (root === "BT") for (const c of cells) c.row = rows - 1 - c.row;
    if (root === "RL") for (const c of cells) c.col = cols - 1 - c.col;
  }

  // Bento sizes: a column shares its widest subgraph's width, a row its tallest one's height.
  const colW = Array.from({ length: cols }, (_, c) =>
    Math.max(0, ...cells.filter((x) => x.col === c).map((x) => x.w)),
  );
  const rowH = Array.from({ length: rows }, (_, r) =>
    Math.max(0, ...cells.filter((x) => x.row === r).map((x) => x.h)),
  );
  const colX: number[] = [];
  colW.reduce((x, w, c) => ((colX[c] = x + w / 2), x + w + gapX), 0);
  const rowY: number[] = [];
  rowH.reduce((y, h, r) => ((rowY[r] = y + h / 2), y + h + gapY), 0);
  for (const c of cells) {
    c.x = colX[c.col]!;
    c.y = rowY[c.row]!;
    if (c.cluster) {
      c.w = colW[c.col]!;
      c.h = rowH[c.row]!;
    }
  }

  // Node positions
  const nodes: LayoutPlan["nodes"] = {};
  const clusters: LayoutPlan["clusters"] = {};
  const boxOf = new Map<string, Box>();
  for (const c of cells) {
    if (c.cluster) {
      clusters[c.id] = { x: c.x, y: c.y, width: c.w, height: c.h };
      boxOf.set(c.id, { id: c.id, x: c.x, y: c.y, w: c.w, h: c.h, order: c.order });
      const contentY = contentCentre(c.cluster, c.y - c.h / 2, c.h);
      for (const [id, rel] of c.members) {
        const size = c.sizes.get(id);
        if (size) {
          // A nested subgraph
          clusters[id] = { x: c.x + rel.x, y: contentY + rel.y, width: size.w, height: size.h };
          boxOf.set(id, {
            id,
            x: c.x + rel.x,
            y: contentY + rel.y,
            w: size.w,
            h: size.h,
            order: clusterById.get(id)!.order,
          });
          continue;
        }
        const n = node.get(id)!;
        nodes[id] = { x: c.x + rel.x, y: contentY + rel.y };
        boxOf.set(id, {
          id,
          x: c.x + rel.x,
          y: contentY + rel.y,
          w: n.width,
          h: n.height,
          order: n.order,
        });
      }
    } else {
      nodes[c.id] = { x: c.x, y: c.y };
      boxOf.set(c.id, { id: c.id, x: c.x, y: c.y, w: c.w, h: c.h, order: c.order });
    }
  }

  // Routes: straight when aligned, else an elbow through the gap between the two cells.
  const edges: Record<string, PlannedEdge> = {};
  const extra: Point[] = [];
  const all0 = [...boxOf.values()];
  for (const e of g.edges) {
    const a = boxOf.get(e.from)!;
    const b = boxOf.get(e.to)!;
    const ca = cellOf.get(e.from)!;
    const cb = cellOf.get(e.to)!;
    // Inside one subgraph the elbow follows its direction; between cells, the gap between them.
    const [pa, pb] = ca === cb ? [a, b] : [boxOf.get(ca.id)!, boxOf.get(cb.id)!];
    const vertical =
      ca === cb && ca.cluster
        ? !horizontal(direction(ca.cluster.dir ?? g.direction))
        : Math.abs(pa.y - pb.y) > Math.abs(pa.x - pb.x);
    let points: Point[];
    if (Math.abs(a.x - b.x) < 1 || Math.abs(a.y - b.y) < 1) {
      points = [a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, b];
    } else if (vertical) {
      const m =
        pa.y < pb.y
          ? (pa.y + pa.h / 2 + pb.y - pb.h / 2) / 2
          : (pa.y - pa.h / 2 + pb.y + pb.h / 2) / 2;
      points = [a, { x: a.x, y: m }, { x: b.x, y: m }, b];
    } else {
      const m =
        pa.x < pb.x
          ? (pa.x + pa.w / 2 + pb.x - pb.w / 2) / 2
          : (pa.x - pa.w / 2 + pb.x + pb.w / 2) / 2;
      points = [a, { x: m, y: a.y }, { x: m, y: b.y }, b];
    }
    // A route that runs through a box it does not join goes round the boxes it would cross
    // instead, on the side where that is shorter, when the way round is clear: it leaves the
    // outermost frame each end is in (but not the other) through the gap beside it.
    {
      // Between cells, the gaps of the grid; inside one, a margin round the two ends.
      const [gx, gy] = ca !== cb ? [gapX / 2, gapY / 2] : [BENTO_GAP / 2, BENTO_GAP / 2];
      const foreign = all0.filter(
        (x) => !holds(x, a) && !holds(x, b) && !holds(a, x) && !holds(b, x),
      );
      const blocked = (pts: Point[]) => foreign.some((x) => crosses(pts, x));
      const hit = foreign.filter((x) => crosses(points, x));
      const outer = (end: Box, other: Box) =>
        all0
          .filter((x) => holds(x, end) && !holds(x, other))
          .reduce((o, x) => (x.w * x.h > o.w * o.h ? x : o), end);
      const [oa, ob] = [outer(a, b), outer(b, a)];
      const ways: Point[][] = [];
      for (const side of [1, -1]) {
        if (!hit.length) break;
        if (vertical) {
          const lane =
            side > 0
              ? Math.max(...hit.map((x) => x.x + x.w / 2)) + gx
              : Math.min(...hit.map((x) => x.x - x.w / 2)) - gx;
          const [ya, yb] =
            oa.y < ob.y
              ? [oa.y + oa.h / 2 + gy, ob.y - ob.h / 2 - gy]
              : [oa.y - oa.h / 2 - gy, ob.y + ob.h / 2 + gy];
          // Its ends move a little towards the side it goes round, off the middle that the
          // straight edges of the same boxes use.
          const [xa, xb] = [a.x + side * Math.min(a.w / 4, 24), b.x + side * Math.min(b.w / 4, 24)];
          ways.push([
            { x: xa, y: a.y },
            { x: xa, y: ya },
            { x: lane, y: ya },
            { x: lane, y: yb },
            { x: xb, y: yb },
            { x: xb, y: b.y },
          ]);
        } else {
          const lane =
            side > 0
              ? Math.max(...hit.map((x) => x.y + x.h / 2)) + gy
              : Math.min(...hit.map((x) => x.y - x.h / 2)) - gy;
          const [xa, xb] =
            oa.x < ob.x
              ? [oa.x + oa.w / 2 + gx, ob.x - ob.w / 2 - gx]
              : [oa.x - oa.w / 2 - gx, ob.x + ob.w / 2 + gx];
          const [ya, yb] = [a.y + side * Math.min(a.h / 4, 12), b.y + side * Math.min(b.h / 4, 12)];
          ways.push([
            { x: a.x, y: ya },
            { x: xa, y: ya },
            { x: xa, y: lane },
            { x: xb, y: lane },
            { x: xb, y: yb },
            { x: b.x, y: yb },
          ]);
        }
      }
      const length = (pts: Point[]) =>
        pts
          .slice(1)
          .reduce((sum, q, i) => sum + Math.abs(q.x - pts[i]!.x) + Math.abs(q.y - pts[i]!.y), 0);
      const way = ways.filter((w) => !blocked(w)).sort((x, y) => length(x) - length(y))[0];
      if (way) points = way;
    }
    // An edge to a subgraph starts or ends on its border, not at its centre (Mermaid draws
    // the route as given): then both its ends are put on their borders here.
    const toCluster = clusters[e.from] !== undefined || clusters[e.to] !== undefined;
    if (toCluster) {
      points = leave(points, a);
      points = leave([...points].reverse(), b).reverse();
      const shape = (id: string) => node.get(id) ?? { shape: "rect" };
      points[0] = toBorder(points[0]!, points[1]!, a, shape(e.from));
      points[points.length - 1] = toBorder(points.at(-1)!, points.at(-2)!, b, shape(e.to));
    }
    const k = Math.floor((points.length - 1) / 2);
    let label =
      points.length === 3 && !toCluster
        ? points[1]!
        : { x: (points[k]!.x + points[k + 1]!.x) / 2, y: (points[k]!.y + points[k + 1]!.y) / 2 };
    // A label on the frame of a subgraph only one end is in (over its title, say) moves to the
    // middle of the longest stretch of the route outside such frames.
    const frames = all0.filter((x) => holds(x, a) !== holds(x, b));
    if (e.label && frames.some((x) => within(label, x))) {
      const free = clearStretch(points, (q) => !frames.some((x) => within(q, x)));
      if (free) label = free;
    }
    extra.push(...points);
    edges[e.id] = {
      points: points.map((p) => ({ x: p.x, y: p.y })),
      curve: "rounded",
      ...(toCluster ? { exact: true } : {}),
      ...(e.label ? { label: { x: label.x, y: label.y } } : {}),
    };
  }

  const all = [...boxOf.values()];
  const xs = [...all.flatMap((b) => [b.x - b.w / 2, b.x + b.w / 2]), ...extra.map((p) => p.x)];
  const ys = [...all.flatMap((b) => [b.y - b.h / 2, b.y + b.h / 2]), ...extra.map((p) => p.y)];
  return {
    engine: `bento ${rows}×${cols}`,
    nodes,
    clusters,
    edges,
    labelShift,
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  };
}

/** True when box `o` holds box `i` (or is it). */
function holds(o: Box, i: Box): boolean {
  return (
    i.x - i.w / 2 >= o.x - o.w / 2 - 0.5 &&
    i.x + i.w / 2 <= o.x + o.w / 2 + 0.5 &&
    i.y - i.h / 2 >= o.y - o.h / 2 - 0.5 &&
    i.y + i.h / 2 <= o.y + o.h / 2 + 0.5
  );
}

/** True when the point is inside the box or on its border. */
function within(p: Point, box: Box): boolean {
  return Math.abs(p.x - box.x) <= box.w / 2 + 1 && Math.abs(p.y - box.y) <= box.h / 2 + 1;
}

/** The middle of the longest stretch of the route whose points are all `ok`, if any. */
function clearStretch(points: Point[], ok: (p: Point) => boolean): Point | undefined {
  const along: Point[] = [];
  points.slice(1).forEach((q, i) => {
    const p = points[i]!;
    const n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 2));
    for (let j = i ? 1 : 0; j <= n; j++)
      along.push({ x: p.x + ((q.x - p.x) * j) / n, y: p.y + ((q.y - p.y) * j) / n });
  });
  let best: [number, number] | undefined;
  for (let i = 0; i < along.length;) {
    if (!ok(along[i]!)) {
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < along.length && ok(along[j + 1]!)) j++;
    if (!best || j - i > best[1] - best[0]) best = [i, j];
    i = j + 1;
  }
  return best && best[1] > best[0] ? along[Math.round((best[0] + best[1]) / 2)] : undefined;
}

/** True when the route (of level and upright segments) runs through the inside of `box`. */
function crosses(points: Point[], box: Box): boolean {
  const [x0, x1, y0, y1] = [
    box.x - box.w / 2 + 1,
    box.x + box.w / 2 - 1,
    box.y - box.h / 2 + 1,
    box.y + box.h / 2 - 1,
  ];
  return points.slice(1).some((q, i) => {
    const p = points[i]!;
    return (
      Math.max(p.x, q.x) > x0 &&
      Math.min(p.x, q.x) < x1 &&
      Math.max(p.y, q.y) > y0 &&
      Math.min(p.y, q.y) < y1
    );
  });
}

/**
 * A route from the centre of `box` that starts where it leaves the box instead (the box's
 * border); a route that never leaves it is returned as it is.
 */
function leave(points: Point[], box: Box): Point[] {
  const [x0, x1, y0, y1] = [
    box.x - box.w / 2,
    box.x + box.w / 2,
    box.y - box.h / 2,
    box.y + box.h / 2,
  ];
  const inside = (p: Point) => p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1;
  for (let i = 0; i < points.length - 1; i++) {
    const [p, q] = [points[i]!, points[i + 1]!];
    if (!inside(p) || inside(q)) continue;
    const [dx, dy] = [q.x - p.x, q.y - p.y];
    const ts = [
      dx > 0 ? (x1 - p.x) / dx : dx < 0 ? (x0 - p.x) / dx : Infinity,
      dy > 0 ? (y1 - p.y) / dy : dy < 0 ? (y0 - p.y) / dy : Infinity,
    ];
    const t = Math.min(...ts);
    return [{ x: p.x + dx * t, y: p.y + dy * t }, ...points.slice(i + 1)];
  }
  return points;
}

/** Size of the grid the cells' rows and columns make. */
function gridSize(cells: Cell[], gapX: number, gapY: number) {
  const cols = Math.max(...cells.map((c) => c.col)) + 1;
  const rows = Math.max(...cells.map((c) => c.row)) + 1;
  let width = gapX * (cols - 1);
  for (let c = 0; c < cols; c++)
    width += Math.max(0, ...cells.filter((x) => x.col === c).map((x) => x.w));
  let height = gapY * (rows - 1);
  for (let r = 0; r < rows; r++)
    height += Math.max(0, ...cells.filter((x) => x.row === r).map((x) => x.h));
  return { width, height };
}
