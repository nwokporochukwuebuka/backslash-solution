import { Router, Request, Response } from "express";
import { ALL_FILTERS } from "../filters";
import { QueryEngine } from "../graph/QueryEngine";

/**
 * Build the router. We take the QueryEngine as a parameter so tests can
 * inject an engine built from a fixture graph.
 */
export function createApiRouter(engine: QueryEngine): Router {
  const router = Router();

  /**
   * GET /api/graph
   *
   * Returns the complete, unfiltered graph. Useful for clients that want
   * to render everything and apply their own filtering client-side.
   */
  router.get("/graph", (_req: Request, res: Response) => {
    res.json(engine.fullGraph());
  });

  /**
   * GET /api/routes
   *
   * Returns the subgraph of nodes/edges that participate in routes
   * matching every active filter. Query params activate filters:
   *
   *   ?startsPublic=true        Routes that begin at a public-exposed node
   *   ?endsAtSink=true          Routes that end at a sink (rds/sqs)
   *   ?hasVulnerability=true    Routes that touch a vulnerable node
   *
   * Filters combine with AND. With no filters, this returns every simple
   * path in the graph (which is a lot — mostly useful for debugging).
   */
  router.get("/routes", (req: Request, res: Response) => {
    const params: Record<string, string | undefined> = {};
    for (const key of Object.keys(req.query)) {
      const v = req.query[key];
      if (typeof v === "string") params[key] = v;
    }

    res.json(engine.query(params));
  });

  /**
   * GET /api/filters
   *
   * Introspection endpoint — lists every filter the server knows about.
   * Useful for clients that want to build a dynamic filter UI.
   */
  router.get("/filters", (_req: Request, res: Response) => {
    res.json({
      filters: ALL_FILTERS.map((f) => ({
        id: f.id,
        description: f.description,
      })),
    });
  });

  return router;
}
