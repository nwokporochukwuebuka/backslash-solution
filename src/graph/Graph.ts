import {
  GraphEdge,
  GraphNode,
  RawEdge,
  RawGraph,
  RawNode,
  Route,
} from "../types";

export class Graph {
  private readonly nodeIndex: Map<string, GraphNode> = new Map();
  private readonly outgoing: Map<string, string[]> = new Map();
  private readonly edges: GraphEdge[] = [];

  constructor(raw: RawGraph) {
    for (const n of raw.nodes) {
      this.nodeIndex.set(n.name, this.normalizeNode(n));
      this.outgoing.set(n.name, []);
    }

    for (const rawEdge of raw.edges) {
      const targets = Array.isArray(rawEdge.to) ? rawEdge.to : [rawEdge.to];

      if (!this.nodeIndex.has(rawEdge.from)) {
        this.registerSyntheticNode(rawEdge.from);
      }

      for (const target of targets) {
        if (!this.nodeIndex.has(target)) {
          this.registerSyntheticNode(target);
        }
        this.edges.push({ from: rawEdge.from, to: target });
        this.outgoing.get(rawEdge.from)!.push(target);
      }
    }
  }

  getNode(name: string): GraphNode | undefined {
    return this.nodeIndex.get(name);
  }

  getAllNodes(): GraphNode[] {
    return Array.from(this.nodeIndex.values());
  }

  getAllEdges(): GraphEdge[] {
    return [...this.edges];
  }

  getNeighbors(name: string): string[] {
    return this.outgoing.get(name) ?? [];
  }

  enumeratePathsFrom(startNode: string, maxDepth = 50): Route[] {
    if (!this.nodeIndex.has(startNode)) return [];

    const routes: Route[] = [];
    const visited = new Set<string>();
    const currentPath: string[] = [];
    const currentEdges: GraphEdge[] = [];

    const dfs = (current: string) => {
      visited.add(current);
      currentPath.push(current);

      routes.push({
        nodes: [...currentPath],
        edges: [...currentEdges],
      });

      if (currentPath.length < maxDepth) {
        for (const neighbor of this.getNeighbors(current)) {
          if (!visited.has(neighbor)) {
            currentEdges.push({ from: current, to: neighbor });
            dfs(neighbor);
            currentEdges.pop();
          }
        }
      }

      visited.delete(current);
      currentPath.pop();
    };

    dfs(startNode);
    return routes;
  }

  enumerateAllPaths(maxDepth = 50): Route[] {
    const all: Route[] = [];
    for (const nodeName of this.nodeIndex.keys()) {
      all.push(...this.enumeratePathsFrom(nodeName, maxDepth));
    }
    return all;
  }

  private normalizeNode(n: RawNode): GraphNode {
    return {
      ...n,
      publicExposed: n.publicExposed ?? false,
      vulnerabilities: n.vulnerabilities ?? [],
    };
  }

  private registerSyntheticNode(name: string): void {
    this.nodeIndex.set(name, {
      name,
      kind: "unknown",
      publicExposed: false,
      vulnerabilities: [],
      metadata: { synthetic: true },
    });
    this.outgoing.set(name, []);
  }
}
