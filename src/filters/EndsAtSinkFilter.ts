import { Graph } from "../graph/Graph";
import { Route } from "../types";
import { RouteFilter } from "./RouteFilter";

/**
 * Matches routes whose LAST node is a sink.
 *
 * A "sink" is anything whose `kind` is not `service` — in this dataset
 * that's `rds` and `sqs`. We deliberately keep the check open-ended
 * (anything that isn't a `service`) so new sink kinds (s3, dynamodb, etc.)
 * are picked up automatically.
 *
 * Activate with: ?endsAtSink=true
 */
const NON_SINK_KINDS = new Set<string>(["service"]);

export class EndsAtSinkFilter implements RouteFilter {
  readonly id = "endsAtSink";
  readonly description =
    'Only routes that terminate at a data-store sink (kind != "service", e.g. rds, sqs).';

  isActive(params: Record<string, string | undefined>): boolean {
    return params[this.id] === "true";
  }

  apply(route: Route, graph: Graph): boolean {
    const lastNodeName = route.nodes[route.nodes.length - 1];
    if (!lastNodeName) return false;
    const node = graph.getNode(lastNodeName);
    if (!node) return false;
    return !NON_SINK_KINDS.has(node.kind);
  }
}
