import { Graph } from '../src/graph/Graph';
import { fixtureGraph } from './fixtures';

describe('Graph', () => {
  const graph = new Graph(fixtureGraph);

  it('registers all raw nodes', () => {
    expect(graph.getAllNodes()).toHaveLength(7);
  });

  it('flattens array-valued `to` into individual edges', () => {
    // svc -> [db, vuln-svc] should become 2 edges
    const svcNeighbors = graph.getNeighbors('svc');
    expect(svcNeighbors).toEqual(expect.arrayContaining(['db', 'vuln-svc']));
    expect(svcNeighbors).toHaveLength(2);
  });

  it('normalizes missing publicExposed to false', () => {
    expect(graph.getNode('api')?.publicExposed).toBe(false);
  });

  it('normalizes missing vulnerabilities to an empty array', () => {
    expect(graph.getNode('api')?.vulnerabilities).toEqual([]);
  });

  describe('enumeratePathsFrom', () => {
    it('returns a length-1 route for the start node itself', () => {
      const routes = graph.enumeratePathsFrom('public-fe');
      expect(routes.some((r) => r.nodes.length === 1 && r.nodes[0] === 'public-fe')).toBe(true);
    });

    it('finds the full path from public-fe to db', () => {
      const routes = graph.enumeratePathsFrom('public-fe');
      const fullPath = routes.find(
        (r) =>
          r.nodes.length === 4 &&
          r.nodes[0] === 'public-fe' &&
          r.nodes[r.nodes.length - 1] === 'db',
      );
      expect(fullPath).toBeDefined();
      expect(fullPath?.nodes).toEqual(['public-fe', 'api', 'svc', 'db']);
    });

    it('returns empty array for an unknown start node', () => {
      expect(graph.enumeratePathsFrom('nope')).toEqual([]);
    });
  });

  it('creates synthetic placeholder nodes for dangling edge targets', () => {
    const weird: typeof fixtureGraph = {
      nodes: [{ name: 'a', kind: 'service', publicExposed: true }],
      edges: [{ from: 'a', to: 'ghost' }],
    };
    const g = new Graph(weird);
    const ghost = g.getNode('ghost');
    expect(ghost).toBeDefined();
    expect(ghost?.kind).toBe('unknown');
    expect(ghost?.metadata?.synthetic).toBe(true);
  });
});
