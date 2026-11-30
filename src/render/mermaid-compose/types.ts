/**
 * Types of the compositional layout (docs/ESPECIFICACION_MERMAID_LAYOUT.md, §4.1): the graph
 * Mermaid measures in the page (mdr-measure) and the plan mdrender hands back to it (mdr-place).
 * Pure data: they cross between Node and the page as JSON.
 */

export type Direction = "TB" | "BT" | "LR" | "RL";

export interface MeasuredNode {
  /** Mermaid's node id. */
  id: string;
  /** Label text, for the lexical rules of the analyser. */
  label: string;
  /** Mermaid's shape name ("squareRect", "diamond", "cylinder", "cyl", "stadium"…). */
  shape: string;
  /** Subgraph that contains the node. */
  parentId?: string;
  /** Order of appearance in the source. */
  order: number;
  /** Size `insertNode` gives the node, in px. */
  width: number;
  height: number;
}

export interface MeasuredEdge {
  /** Mermaid's edge id ("L_A_B_0"). */
  id: string;
  from: string;
  to: string;
  label: string;
  labelWidth: number;
  labelHeight: number;
  pattern: "normal" | "dotted" | "thick" | "invisible" | string;
  /** "arrow_point", "arrow_open" (no arrowhead)… */
  type: string;
  /** 1 for -->, 2 for --->, … */
  minlen: number;
  order: number;
}

export interface MeasuredCluster {
  id: string;
  title: string;
  titleWidth: number;
  titleHeight: number;
  parentId?: string;
  dir?: string;
  order: number;
}

export interface MeasuredGraph {
  /** Direction as Mermaid read it ("TB", "TD", "LR"…). */
  direction: string;
  nodes: MeasuredNode[];
  edges: MeasuredEdge[];
  clusters: MeasuredCluster[];
}

export interface Point {
  x: number;
  y: number;
}

export interface PlannedEdge {
  /**
   * Route from the source's centre to the target's centre, at least three points: Mermaid
   * replaces the first and last with the shapes' borders, towards the second and the
   * penultimate (§12.2, rule 1). With `exact`, a route already ending on the borders, drawn
   * as given (rule 6).
   */
  points: Point[];
  exact?: boolean;
  /** Mermaid curve for this edge ("rounded", "basis", "catmullRom"…). */
  curve?: string;
  /** Centre of the edge label: Mermaid does not compute it (rule 2). */
  label?: Point;
}

export interface LayoutPlan {
  /** Engine that made the plan, for --verbose. */
  engine: string;
  /** Node centres. */
  nodes: Record<string, Point>;
  /** Subgraph boxes (centre and size). */
  clusters: Record<string, Point & { width: number; height: number }>;
  edges: Record<string, PlannedEdge>;
  /** Mermaid adds half the subgraph title margin to every edge label's y (rule 2). */
  labelShift: number;
  /**
   * Boxes to draw larger than measured (width and height), e.g. to give siblings one width.
   * Mermaid's rectangles grow to it; shapes that size themselves from their label may not.
   */
  sizes?: Record<string, { width: number; height: number }>;
  /** Size of the drawing, to score the plan before drawing it. */
  width: number;
  height: number;
}

/** Sizes Mermaid gave what mdr-place drew, to check them against the measurement. */
export interface PlacedSizes {
  nodes: Record<string, { width: number; height: number }>;
  clusters: Record<string, { width: number; height: number }>;
}
