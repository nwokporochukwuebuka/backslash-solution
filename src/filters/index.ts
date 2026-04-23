import { Graph } from "../graph/Graph";
import { Route } from "../types";
import { EndsAtSinkFilter } from "./EndsAtSinkFilter";
import { HasVulnerabilityFilter } from "./HasVulnerabilityFilter";
import { RouteFilter } from "./RouteFilter";
import { StartsAtPublicFilter } from "./StartsAtPublicFilter";

export const ALL_FILTERS: RouteFilter[] = [
  new StartsAtPublicFilter(),
  new EndsAtSinkFilter(),
  new HasVulnerabilityFilter(),
];

export function resolveActiveFilters(
  params: Record<string, string | undefined>,
): RouteFilter[] {
  return ALL_FILTERS.filter((f) => f.isActive(params));
}

export function applyFilters(
  routes: Route[],
  filters: RouteFilter[],
  graph: Graph,
  params: Record<string, string | undefined>,
): Route[] {
  if (filters.length === 0) return routes;
  return routes.filter((route) =>
    filters.every((f) => f.apply(route, graph, params)),
  );
}

export { RouteFilter } from "./RouteFilter";
