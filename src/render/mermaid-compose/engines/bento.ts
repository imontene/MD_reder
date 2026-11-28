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
 * Subgraphs nested in others are left to classic for now.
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
import { backEdges, direction, horizontal, layered, type Box, type Room } from "./provisional.js";

/** Space between a subgraph's border and its nodes. */
export const BENTO_PAD = 16;
/** Gap between cells across the flow. */
export const BENTO_GAP = 32;
/** Gap between cells along the flow (edges and their labels go through it). */
export const BENTO_GAP_ALONG = 56;

interface Cell {
  id: string;
  cluster?: MeasuredCluster;
  /** Members' centres relative to the centre of the subgraph's content. */
  members: Map<string, Point>;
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
  if (g.clusters.some((c) => c.parentId)) return { fallback: "nested subgraphs (later)" };
  const root = direction(g.direction);
  const visible = g.edges.filter((e) => e.pattern !== "invisible");
  const node = new Map(g.nodes.map((n) => [n.id, n]));

  // Cells: each subgraph with its nodes laid out inside it, and each node outside any subgraph.
  const cells: Cell[] = [];
  const cellOf = new Map<string, Cell>();
  for (const c of g.clusters) {
    const boxes: Box[] = g.nodes
      .filter((n) => n.parentId === c.id)
      .map((n) => ({ id: n.id, x: 0, y: 0, w: n.width, h: n.height, order: n.order }));
    const ids = new Set(boxes.map((b) => b.id));
    const inner = visible.filter((e) => ids.has(e.from) && ids.has(e.to));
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
    const cell: Cell = {
      id: c.id,
      cluster: c,
      members: new Map(boxes.map((b) => [b.id, { x: b.x - cx, y: b.y - cy }])),
      contentW,
      contentH,
      w: Math.max(contentW, c.titleWidth) + 2 * BENTO_PAD,
      h: titleBlock(c) + contentH + 2 * BENTO_PAD,
      // Mermaid lists subgraphs last to first: order them by their first node instead.
      order: boxes.length ? Math.min(...boxes.map((b) => b.order)) : c.order,
      row: 0,
      col: 0,
      x: 0,
      y: 0,
    };
    cells.push(cell);
    cellOf.set(c.id, cell);
    for (const b of boxes) cellOf.set(b.id, cell);
  }
  for (const n of g.nodes.filter((n) => !n.parentId)) {
    const cell: Cell = {
      id: n.id,
      members: new Map(),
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
      const band = titleBlock(c.cluster) + BENTO_PAD;
      const contentY = c.y - c.h / 2 + band + (c.h - band - BENTO_PAD) / 2;
      for (const [id, rel] of c.members) {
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
    const label =
      points.length === 3
        ? points[1]!
        : { x: (points[1]!.x + points[2]!.x) / 2, y: (points[1]!.y + points[2]!.y) / 2 };
    extra.push(...points);
    edges[e.id] = {
      points: points.map((p) => ({ x: p.x, y: p.y })),
      curve: "rounded",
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
