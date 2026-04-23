import path from 'path';
import { loadGraphFromFile } from '../src/utils/loadGraph';
import { QueryEngine } from '../src/graph/QueryEngine';

/**
 * Smoke test against the real Train Ticket dataset — proves the loader,
 * normalizer, and filters all cope with the actual JSON. Kept separate
 * from the fixture-based tests so those stay fast and isolated.
 */
describe('Train Ticket dataset', () => {
  const filePath = path.resolve(__dirname, '..', 'data', 'train-ticket.json');
  const graph = loadGraphFromFile(filePath);
  const engine = new QueryEngine(graph);

  it('loads the dataset with a sensible number of nodes and edges', () => {
    // Real file: 45 explicit nodes + 1 synthetic (assurance-service)
    expect(graph.getAllNodes().length).toBeGreaterThanOrEqual(45);
    expect(graph.getAllEdges().length).toBeGreaterThan(50);
  });

  it('single filters all match at least one route', () => {
    expect(
      engine.query({ startsPublic: 'true' }).meta.totalRoutes,
    ).toBeGreaterThan(0);
    expect(
      engine.query({ endsAtSink: 'true' }).meta.totalRoutes,
    ).toBeGreaterThan(0);
    expect(
      engine.query({ hasVulnerability: 'true' }).meta.totalRoutes,
    ).toBeGreaterThan(0);
  });

  it('endsAtSink + hasVulnerability finds scary paths to data stores', () => {
    // order-service has a vuln AND connects to prod-postgresdb.
    // Many internal callers reach order-service, so this combo should
    // return a healthy set of routes.
    const res = engine.query({
      endsAtSink: 'true',
      hasVulnerability: 'true',
    });
    expect(res.routes.length).toBeGreaterThan(0);

    for (const r of res.routes) {
      const last = graph.getNode(r.nodes[r.nodes.length - 1]);
      expect(last?.kind).not.toBe('service');
      expect(
        r.nodes.some(
          (n) => (graph.getNode(n)?.vulnerabilities.length ?? 0) > 0,
        ),
      ).toBe(true);
    }
  });

  it(
    'startsPublic + anything returns zero — a genuine dataset observation',
    () => {
      // In this JSON:
      //   - `frontend` only edges to `admin-basic-info-service`, which
      //     only reaches contacts/station/train/price/config — none of
      //     which touch a vuln or a sink.
      //   - `gateway-service` has NO outgoing edges in the JSON at all
      //     (a surprising omission given its central role in the real
      //     architecture).
      // So paths starting at a public node can't reach a sink or a vuln
      // in this dataset. The API correctly reports this.
      expect(
        engine.query({ startsPublic: 'true', endsAtSink: 'true' }).meta
          .totalRoutes,
      ).toBe(0);
      expect(
        engine.query({
          startsPublic: 'true',
          hasVulnerability: 'true',
        }).meta.totalRoutes,
      ).toBe(0);
    },
  );
});
