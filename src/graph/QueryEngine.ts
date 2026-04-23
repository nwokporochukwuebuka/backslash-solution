import { Graph } from "../graph/Graph";
import { applyFilters, resolveActiveFilters } from "../filters";
import { GraphEdge, GraphNode, GraphResponse, Route } from "../types";

export class QueryEngine {
  constructor(private readonly graph: Graph) {}

  query(params: Record<string, string | undefined>): GraphResponse {
    const activeFilters = resolveActiveFilters(params);

    // Enumerate all simple paths, then filter.
    //
    // Performance note: on a graph with N nodes and high connectivity,
    // the number of simple paths can be exponential. For the Train Ticket
    // graph (~45 nodes, sparse) this is fine. For larger graphs we would:
    //   - push filter predicates down into the DFS to prune early
    //   - stream routes rather than materialize
    //   - add pagination
    const allRoutes = this.graph.enumerateAllPaths();
    const matched = applyFilters(allRoutes, activeFilters, this.graph, params);

    return this.buildResponse(
      matched,
      activeFilters.map((f) => f.id),
    );
  }

  /**
   * Return the full graph — useful for clients that want to render
   * everything and filter on their end.
   */
  fullGraph(): GraphResponse {
    const nodes = this.graph.getAllNodes();
    const edges = this.graph.getAllEdges();
    return {
      nodes,
      edges,
      routes: [],
      meta: {
        totalRoutes: 0,
        appliedFilters: [],
      },
    };
  }

  /**
   * Build the client-friendly response: deduplicate nodes/edges across
   * all matched routes so the client can render one graph, not N overlapping
   * ones.
   */
  private buildResponse(
    routes: Route[],
    appliedFilters: string[],
  ): GraphResponse {
    const nodeSet = new Set<string>();
    const edgeSet = new Set<string>(); // key = `${from}->${to}`

    for (const route of routes) {
      for (const n of route.nodes) nodeSet.add(n);
      for (const e of route.edges) edgeSet.add(`${e.from}->${e.to}`);
    }

    const nodes: GraphNode[] = Array.from(nodeSet)
      .map((name) => this.graph.getNode(name))
      .filter((n): n is GraphNode => !!n);

    const edges: GraphEdge[] = Array.from(edgeSet).map((key) => {
      const [from, to] = key.split("->");
      return { from, to };
    });

    return {
      nodes,
      edges,
      routes,
      meta: {
        totalRoutes: routes.length,
        appliedFilters,
      },
    };
  }
}
