import { Graph } from '../src/graph/Graph';
import { QueryEngine } from '../src/graph/QueryEngine';
import { fixtureGraph } from './fixtures';

describe('Filters (via QueryEngine)', () => {
  const graph = new Graph(fixtureGraph);
  const engine = new QueryEngine(graph);

  describe('startsPublic', () => {
    it('keeps only routes starting at public-fe', () => {
      const res = engine.query({ startsPublic: 'true' });
      for (const r of res.routes) {
        expect(r.nodes[0]).toBe('public-fe');
      }
      expect(res.routes.length).toBeGreaterThan(0);
    });
  });

  describe('endsAtSink', () => {
    it('keeps only routes ending at a non-service node', () => {
      const res = engine.query({ endsAtSink: 'true' });
      for (const r of res.routes) {
        const last = r.nodes[r.nodes.length - 1];
        const lastNode = graph.getNode(last);
        expect(lastNode?.kind).not.toBe('service');
      }
      expect(res.routes.length).toBeGreaterThan(0);
    });
  });

  describe('hasVulnerability', () => {
    it('keeps only routes that include a vulnerable node', () => {
      const res = engine.query({ hasVulnerability: 'true' });
      for (const r of res.routes) {
        const hasVuln = r.nodes.some(
          (n) => (graph.getNode(n)?.vulnerabilities.length ?? 0) > 0,
        );
        expect(hasVuln).toBe(true);
      }
      expect(res.routes.length).toBeGreaterThan(0);
    });
  });

  describe('composition (AND)', () => {
    it('applies all three filters simultaneously', () => {
      const res = engine.query({
        startsPublic: 'true',
        endsAtSink: 'true',
        hasVulnerability: 'true',
      });
      // In our fixture, the only route matching all three is:
      // public-fe -> api -> svc -> vuln-svc -> queue
      expect(res.routes).toHaveLength(1);
      expect(res.routes[0].nodes).toEqual([
        'public-fe',
        'api',
        'svc',
        'vuln-svc',
        'queue',
      ]);
      expect(res.meta.appliedFilters).toEqual(
        expect.arrayContaining([
          'startsPublic',
          'endsAtSink',
          'hasVulnerability',
        ]),
      );
    });

    it('returns all paths when no filters are active', () => {
      const res = engine.query({});
      expect(res.meta.appliedFilters).toEqual([]);
      expect(res.routes.length).toBeGreaterThan(0);
    });
  });

  describe('response shape', () => {
    it('deduplicates nodes and edges across matched routes', () => {
      const res = engine.query({ startsPublic: 'true' });

      const nodeNames = res.nodes.map((n) => n.name);
      expect(new Set(nodeNames).size).toBe(nodeNames.length);

      const edgeKeys = res.edges.map((e) => `${e.from}->${e.to}`);
      expect(new Set(edgeKeys).size).toBe(edgeKeys.length);
    });
  });
});
