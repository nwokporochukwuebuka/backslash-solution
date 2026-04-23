import request from 'supertest';
import { createApp } from '../src/app';
import { Graph } from '../src/graph/Graph';
import { fixtureGraph } from './fixtures';

describe('HTTP API', () => {
  const graph = new Graph(fixtureGraph);
  const app = createApp(graph);

  it('GET /health returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('GET /api/filters lists every registered filter', async () => {
    const res = await request(app).get('/api/filters');
    expect(res.status).toBe(200);
    const ids = res.body.filters.map((f: { id: string }) => f.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'startsPublic',
        'endsAtSink',
        'hasVulnerability',
      ]),
    );
  });

  it('GET /api/graph returns every node and edge', async () => {
    const res = await request(app).get('/api/graph');
    expect(res.status).toBe(200);
    expect(res.body.nodes.length).toBe(fixtureGraph.nodes.length);
    // fixture has 6 edges once arrays are flattened
    expect(res.body.edges.length).toBe(6);
  });

  it('GET /api/routes with all three filters returns the expected path', async () => {
    const res = await request(app)
      .get('/api/routes')
      .query({
        startsPublic: 'true',
        endsAtSink: 'true',
        hasVulnerability: 'true',
      });
    expect(res.status).toBe(200);
    expect(res.body.meta.totalRoutes).toBe(1);
    expect(res.body.routes[0].nodes).toEqual([
      'public-fe',
      'api',
      'svc',
      'vuln-svc',
      'queue',
    ]);
  });

  it('unknown paths 404', async () => {
    const res = await request(app).get('/nope');
    expect(res.status).toBe(404);
  });
});
