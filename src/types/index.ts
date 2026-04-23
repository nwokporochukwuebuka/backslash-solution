/**
 * Domain types for the graph and the query API.
 *
 * The input JSON is relatively loose — `edges[].to` can be either a string
 * or an array of strings, and `vulnerabilities`/`metadata` are optional.
 * We model the raw shape (`Raw*`) separately from the normalized shape
 * the rest of the app consumes.
 */

// --- Raw shapes (as they appear in the input JSON) ---

export type NodeKind = 'service' | 'rds' | 'sqs' | string; // kept open for forward compat

export interface Vulnerability {
  file: string;
  severity: 'low' | 'medium' | 'high' | 'critical' | string;
  message: string;
  metadata?: Record<string, unknown>;
}

export interface RawNode {
  name: string;
  kind: NodeKind;
  language?: string;
  path?: string;
  publicExposed?: boolean;
  vulnerabilities?: Vulnerability[];
  metadata?: Record<string, unknown>;
}

export interface RawEdge {
  from: string;
  to: string | string[];
}

export interface RawGraph {
  nodes: RawNode[];
  edges: RawEdge[];
}

// --- Normalized shapes used internally ---

export interface GraphNode extends RawNode {
  // Normalized, always present
  publicExposed: boolean;
  vulnerabilities: Vulnerability[];
}

export interface GraphEdge {
  from: string;
  to: string;
}

/**
 * A Route is a directed simple path through the graph:
 * a sequence of node names where each consecutive pair is
 * connected by an edge and no node is visited twice.
 */
export interface Route {
  nodes: string[]; // e.g. ['frontend', 'admin-basic-info-service', 'train-service']
  edges: GraphEdge[]; // the edges that make up this route (length = nodes.length - 1)
}

/**
 * API response: a graph structure the client can render directly.
 * Contains only the nodes and edges that appear in the matched routes.
 */
export interface GraphResponse {
  nodes: GraphNode[];
  edges: GraphEdge[];
  routes: Route[];
  meta: {
    totalRoutes: number;
    appliedFilters: string[];
  };
}
