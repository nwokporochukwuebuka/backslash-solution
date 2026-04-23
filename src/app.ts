import express, { Application, Request, Response } from 'express';
import { QueryEngine } from './graph/QueryEngine';
import { Graph } from './graph/Graph';
import { createApiRouter } from './routes/api';

/**
 * Build and return the Express app. Kept separate from `index.ts` so
 * supertest can import it directly without starting a real HTTP server.
 */
export function createApp(graph: Graph): Application {
  const app = express();
  const engine = new QueryEngine(graph);

  app.use(express.json());

  // Health check — handy for ops and for integration tests.
  app.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.use('/api', createApiRouter(engine));

  // Fallback 404
  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not Found' });
  });

  return app;
}
