import { Graph } from "../graph/Graph";
import { Route } from "../types";

export interface RouteFilter {
  readonly id: string;

  readonly description: string;

  isActive(params: Record<string, string | undefined>): boolean;

  apply(
    route: Route,
    graph: Graph,
    params: Record<string, string | undefined>,
  ): boolean;
}
