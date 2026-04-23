import { Graph } from '../graph/Graph';
import { Route } from '../types';
import { RouteFilter } from './RouteFilter';

/**
 * Matches routes whose FIRST node has `publicExposed: true`.
 *
 * Activate with: ?startsPublic=true
 */
export class StartsAtPublicFilter implements RouteFilter {
  readonly id = 'startsPublic';
  readonly description =
    'Only routes that start at a public-exposed service (publicExposed: true).';

  isActive(params: Record<string, string | undefined>): boolean {
    return params[this.id] === 'true';
  }

  apply(route: Route, graph: Graph): boolean {
    const firstNodeName = route.nodes[0];
    if (!firstNodeName) return false;
    const node = graph.getNode(firstNodeName);
    return node?.publicExposed === true;
  }
}
