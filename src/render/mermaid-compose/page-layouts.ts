/**
 * The two Mermaid layout algorithms mdrender registers in its Mermaid page (§3.1 of
 * docs/ESPECIFICACION_MERMAID_LAYOUT.md), as source text like FILL_PROBE: no build step touches
 * them. Mermaid hands a layout its nodes and edges (`LayoutData`) and its drawing functions
 * (`insertNode`, `insertCluster`, `insertEdge`…); these only measure and draw, mdrender decides
 * the positions in Node.
 *
 * - mdr-measure draws every node, subgraph title and edge label once, off the final drawing,
 *   and leaves the sizes Mermaid gave them in `globalThis.mdrMeasured` (a MeasuredGraph).
 * - mdr-place draws the diagram at the positions of `globalThis.mdrPlan` (a LayoutPlan) and
 *   leaves the sizes it drew in `globalThis.mdrPlaced`. A plan that misses a node or an edge
 *   throws, and the diagram falls back to classic.
 */

export const MEASURE_LAYOUT_NAME = "mdr-measure";
export const PLACE_LAYOUT_NAME = "mdr-place";

const MEASURE = `{ name: "${MEASURE_LAYOUT_NAME}", loader: async () => ({ render: async (data, svg, h) => {
  const scratch = svg.insert("g").attr("class", "mdr-measure");
  const out = { direction: data.direction, nodes: [], edges: [], clusters: [] };
  let order = 0;
  for (const n of data.nodes) {
    if (n.isGroup) {
      const probe = { ...n, x: 0, y: 0, width: 0, height: 0 };
      const r = await h.insertCluster(scratch, probe);
      out.clusters.push({ id: n.id, title: String(n.label ?? ""), parentId: n.parentId, dir: n.dir,
        titleWidth: r.labelBBox.width, titleHeight: r.labelBBox.height, order: order++ });
    } else {
      await h.insertNode(scratch, n, { config: data.config, dir: data.direction });
      out.nodes.push({ id: n.id, label: String(n.label ?? ""), shape: n.shape, parentId: n.parentId,
        width: n.width, height: n.height, order: order++ });
    }
  }
  for (const e of data.edges) {
    if (e.label) await h.insertEdgeLabel(scratch, e);
    out.edges.push({ id: e.id, from: e.start, to: e.end, label: e.label || "",
      labelWidth: e.label ? e.width : 0, labelHeight: e.label ? e.height : 0,
      pattern: e.pattern, type: e.type, minlen: e.minlen ?? 1, order: order++ });
  }
  globalThis.mdrMeasured = out;
} }) }`;

const PLACE = `{ name: "${PLACE_LAYOUT_NAME}", loader: async () => ({ render: async (data, svg, h) => {
  const plan = globalThis.mdrPlan;
  if (!plan) throw new Error("mdr-place: no plan");
  const placed = { nodes: {}, clusters: {} };
  h.insertMarkers(svg, data.markers, data.type, data.diagramId);
  const clustersG = svg.insert("g").attr("class", "clusters");
  const edgePathsG = svg.insert("g").attr("class", "edgePaths");
  const edgeLabelsG = svg.insert("g").attr("class", "edgeLabels");
  const nodesG = svg.insert("g").attr("class", "nodes");
  const byId = new Map(data.nodes.map((n) => [n.id, n]));
  for (const n of data.nodes.filter((n) => n.isGroup)) {
    const c = plan.clusters[n.id];
    if (!c) throw new Error("mdr-place: no position for subgraph " + n.id);
    Object.assign(n, c);
    await h.insertCluster(clustersG, n);
    placed.clusters[n.id] = { width: n.width, height: n.height };
  }
  for (const n of data.nodes.filter((n) => !n.isGroup)) {
    const p = plan.nodes[n.id];
    if (!p) throw new Error("mdr-place: no position for node " + n.id);
    const size = plan.sizes && plan.sizes[n.id];
    if (size) { n.width = size.width; n.height = size.height; }
    const el = await h.insertNode(nodesG, n, { config: data.config, dir: data.direction });
    n.x = p.x;
    n.y = p.y;
    el.attr("transform", "translate(" + p.x + ", " + p.y + ")");
    placed.nodes[n.id] = { width: n.width, height: n.height };
  }
  for (const e of data.edges) {
    const p = plan.edges[e.id];
    if (!p || !p.points || p.points.length < (p.exact ? 2 : 3)) throw new Error("mdr-place: no route for edge " + e.id);
    if (e.label) await h.insertEdgeLabel(edgeLabelsG, e);
    e.points = p.points.map((q) => ({ x: q.x, y: q.y }));
    if (p.curve) e.curve = p.curve;
    if (p.label) {
      e.x = p.label.x;
      e.y = p.label.y - plan.labelShift;
    }
    const paths = h.insertEdge(edgePathsG, e, new Map(), data.type, byId.get(e.start), byId.get(e.end), data.diagramId, !!p.exact);
    h.positionEdgeLabel(e, paths);
  }
  globalThis.mdrPlaced = placed;
} }) }`;

/** Script that registers both layouts with the page's Mermaid (run once per page). */
export const REGISTER_LAYOUTS = `mermaid.registerLayoutLoaders([${MEASURE}, ${PLACE}]);`;
