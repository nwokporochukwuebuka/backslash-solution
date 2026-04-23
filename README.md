# Graph Query API

A REST API for querying the Train Ticket microservices dependency graph.
Loads a JSON description of nodes and edges, enumerates routes through
the graph, and exposes filterable queries over HTTP.

Built with **TypeScript + Express**, tested with **Jest + supertest**.

---

## Quick start

```bash
npm install
npm run build
npm start            # listens on :3000 by default
# or for development:
npm run dev          # ts-node-dev, auto-restart on save
npm test             # 23 tests, ~5 seconds
```

Then try:

```bash
curl 'http://localhost:3000/health'
curl 'http://localhost:3000/api/filters'
curl 'http://localhost:3000/api/graph'
curl 'http://localhost:3000/api/routes?endsAtSink=true&hasVulnerability=true'
```

Point the server at a different JSON file via `GRAPH_DATA`:

```bash
GRAPH_DATA=/path/to/other.json npm start
```

---

## Endpoints

| Method | Path           | Description                                                         |
| ------ | -------------- | ------------------------------------------------------------------- |
| GET    | `/health`      | Liveness check.                                                     |
| GET    | `/api/filters` | Lists every registered filter (introspection for dynamic UIs).      |
| GET    | `/api/graph`   | Returns the full, unfiltered graph.                                 |
| GET    | `/api/routes`  | Returns the subgraph of routes matching the query-string filters.   |

### `/api/routes` — built-in filters

Every filter is a boolean query-param flag. Multiple filters **combine with AND**.

| Query param             | Meaning                                                                     |
| ----------------------- | --------------------------------------------------------------------------- |
| `startsPublic=true`     | Route starts at a node where `publicExposed: true`.                         |
| `endsAtSink=true`       | Route ends at a non-service node (`rds`, `sqs`, etc.).                      |
| `hasVulnerability=true` | Route passes through at least one node with ≥ 1 `vulnerabilities` entry.    |

### Response shape

All endpoints that return graph data use the same shape, designed for
direct consumption by graph-rendering libraries like
[Cytoscape](https://js.cytoscape.org/),
[D3](https://d3js.org/),
or [React Flow](https://reactflow.dev/):

```json
{
  "nodes": [
    { "name": "order-service", "kind": "service", "publicExposed": false, "vulnerabilities": [...] }
  ],
  "edges": [
    { "from": "order-service", "to": "prod-postgresdb" }
  ],
  "routes": [
    {
      "nodes": ["auth-service", "prod-postgresdb"],
      "edges": [{ "from": "auth-service", "to": "prod-postgresdb" }]
    }
  ],
  "meta": {
    "totalRoutes": 41,
    "appliedFilters": ["endsAtSink", "hasVulnerability"]
  }
}
```

- `nodes` / `edges` are **deduplicated** across all matched routes — one
  visualization, not N overlapping ones.
- `routes` lists each matched path individually, so a client can highlight
  a single route on demand.
- `meta.appliedFilters` echoes back which filters actually ran — useful for
  debugging misspelled params.

---

## Project structure

```
src/
├── index.ts                    # server bootstrap
├── app.ts                      # Express app factory (kept separate for testability)
├── types/index.ts              # shared domain types
├── graph/
│   ├── Graph.ts                # in-memory graph, adjacency list, path enumeration
│   └── QueryEngine.ts          # runs filters, builds the API response
├── filters/
│   ├── RouteFilter.ts          # the extension point interface
│   ├── StartsAtPublicFilter.ts
│   ├── EndsAtSinkFilter.ts
│   ├── HasVulnerabilityFilter.ts
│   └── index.ts                # registry + composer
├── routes/api.ts               # Express route definitions
└── utils/loadGraph.ts          # JSON loader
tests/
├── fixtures.ts                 # small hand-crafted graph for fast tests
├── graph.test.ts               # Graph unit tests
├── filters.test.ts             # filter unit tests
├── api.test.ts                 # HTTP integration tests via supertest
└── dataset.test.ts             # smoke test against the real train-ticket.json
```

---

## Design decisions

### 1. Filter strategy pattern with a central registry

The brief's most important requirement was "build the API to be generic
so additional filters can be added easily." Every filter is a class
implementing a small interface:

```ts
interface RouteFilter {
  readonly id: string;
  readonly description: string;
  isActive(params: Record<string, string | undefined>): boolean;
  apply(route, graph, params): boolean;
}
```

Adding a new filter is a three-step change:

1. Create a class that implements `RouteFilter`.
2. Add it to the `ALL_FILTERS` array in `src/filters/index.ts`.
3. Done — `/api/filters` surfaces it automatically, and `/api/routes`
   activates it whenever the corresponding query param is set.

Filters receive the full `params` map, not just their own flag, so
future **parameterized** filters (e.g. `?minSeverity=high`,
`?passesThroughService=train-service`) need no changes to the engine.
See "Future work" below.

### 2. Filters combine with AND, not OR

A route is kept only if it matches **every** active filter. This matches
the most common security-audit question — *"which public paths reach a
sink through a vulnerable node?"* — which is a conjunction. If
disjunctive or nested boolean logic is needed later, the cleanest
extension is a single `?filter=<expression>` param parsed into an AST;
see "Future work."

### 3. A "route" is a directed simple path

Ambiguous in the brief, so I made a concrete choice: a route is a
sequence of nodes where consecutive pairs are connected by an edge and
**no node is visited twice**. Rationale:

- Cycles exist in this graph (e.g., `cancel-service → order-service`
  plus `preserve-service` patterns) and without simple-path semantics
  the result set would be infinite.
- Simple paths are also the natural unit for a security reviewer:
  *"show me the distinct attack paths."*
- Length-1 routes (just a single node) are included, so a
  `hasVulnerability=true` query still surfaces `order-service` on its
  own even if no multi-hop route exists.

### 4. Full-enumerate-then-filter

The current `QueryEngine` enumerates all simple paths from every node,
then runs filters over the results. For the Train Ticket graph (47
nodes, 98 edges, sparse) this is instantaneous. For a graph with
hundreds of highly-connected nodes, simple-path enumeration is
exponential, and filters would need to be pushed down into the DFS to
prune early. The interface doesn't change — only the internal
implementation does. Flagged as a `// Performance note` in
`QueryEngine.ts`.

### 5. Synthetic nodes for dangling edge references

The input JSON references `assurance-service` in two edges
(`preserve-service` and `preserve-other-service`) but has **no node
definition** for it. Rather than crash or silently drop those edges, I
create a placeholder `GraphNode` with `kind: 'unknown'` and
`metadata.synthetic: true`. This way:

- Queries don't fail on a data bug.
- The dangling reference is visible in the output (so a reviewer can
  spot it).
- The fix path is obvious — either add the node definition, or remove
  the edges.

### 6. Normalize the raw JSON at load time

`edges[].to` can be either a string (`consign-service → "consign-price-service"`)
or an array of strings. `publicExposed` and `vulnerabilities` are
optional. Rather than sprinkle defensive checks everywhere, the `Graph`
constructor normalizes once: every edge becomes a single `{ from, to }`,
every node gets explicit defaults. Filters and the query engine work
against the clean normalized shape.

### 7. App factory pattern for testability

`createApp(graph)` returns an Express `Application` without calling
`listen()`. The bootstrap in `index.ts` is the only place that binds a
port. This lets `supertest` exercise every HTTP route without opening a
real socket — see `tests/api.test.ts`.

---

## Assumptions

These are places where the brief was open to interpretation. My
reading is written down here so a reviewer can challenge any of them.

| # | Assumption                                                                                                                                                                                                                                                             |
| - | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 | **"Route" = directed simple path.** No node visited twice. Length-1 paths (a single node) count. See Design Decision #3.                                                                                                                                               |
| 2 | **Filters combine with AND.** See #2.                                                                                                                                                                                                                                  |
| 3 | **"Sink" = anything whose `kind` is not `service`.** This covers `rds` and `sqs` in the current dataset and auto-picks up future sink kinds (`s3`, `dynamodb`, etc.) without code changes.                                                                              |
| 4 | **"Vulnerability in one of the nodes" = at least one node on the path has a non-empty `vulnerabilities` array.** Severity is not considered by the built-in filter, but the interface supports adding a severity-aware filter trivially.                               |
| 5 | **Dangling edge references get synthetic nodes**, not errors. See #5.                                                                                                                                                                                                  |
| 6 | **`gateway-service` has no outgoing edges in the JSON.** Surprising given its role in the real architecture — in the real repo the gateway routes to every public-facing service — but I didn't invent edges to fix it. The API reports zero traversals from it, which is truthful given the input. |
| 7 | **The input JSON is loaded at startup and kept in memory.** No database, no hot reload. Restart the server to pick up changes, or point `GRAPH_DATA` at a new file.                                                                                                    |
| 8 | **Query params are strings, case-sensitive, lowercase-first.** `?startsPublic=true` works; `?STARTSPUBLIC=TRUE` does not. This matches standard REST conventions.                                                                                                       |

---

## Data observations

A few things about the supplied JSON that are worth flagging (not bugs
in the code, observations about the data):

- **`gateway-service` has zero outgoing edges** — so paths starting at
  it terminate immediately. In the real Train Ticket repo the gateway
  is the central routing hop; its absence here means
  `?startsPublic=true&endsAtSink=true` returns zero routes, which is a
  correct reflection of the JSON as given.
- **`frontend` only connects to `admin-basic-info-service`**, which
  only reaches config/contacts/station/train/price — none of which
  touch a vuln or a sink. So `?startsPublic=true&hasVulnerability=true`
  also returns zero.
- **`auth-service` has a `medium`-severity finding** whose `message`
  describes SQL injection but whose `metadata.cwe` is CWE-22 (path
  traversal). The two don't match. Same mismatch exists on one of
  `order-service`'s findings. Not something for the API to fix, but
  worth a heads-up.
- **`assurance-service` is referenced but never defined** (see #5).
- There are **2 public-exposed nodes** (`frontend`, `gateway-service`),
  **2 vulnerable nodes** (`auth-service`, `order-service`), and
  **2 sinks** (`prod-postgresdb`, `prod-sqs`).
- `endsAtSink=true` alone returns 50 routes. `hasVulnerability=true`
  alone returns 123 routes. `endsAtSink=true&hasVulnerability=true`
  returns 41 routes — these are arguably the most interesting results
  in the dataset: *any path leading through a known-vulnerable service
  into persistent storage.*

---

## Future work

The design leaves clear extension points. Things that would be natural
next steps:

1. **Parameterized filters.** E.g. `?minSeverity=high`,
   `?passesThroughService=order-service`, `?maxDepth=5`. The
   `RouteFilter.apply` signature already receives the full params map,
   so adding these is purely additive.
2. **OR / composite boolean logic.** A single
   `?filter=(startsPublic AND (endsAtSink OR hasVulnerability))` param
   parsed into an AST. Would replace `applyFilters`'s `.every()` with
   a tree evaluator.
3. **Push filters into the DFS.** For large graphs, the full-enumerate
   approach blows up. Filter predicates that depend only on the start
   node or already-visited set can prune entire subtrees during
   traversal.
4. **Pagination on `/api/routes`.** For the same large-graph reason.
5. **Route-endpoint pinning.** `?from=frontend&to=prod-postgresdb` to
   answer "can X reach Y and how?"
6. **Caching the enumerated path set** behind an ETag. The graph is
   immutable at runtime, so every query answer is fully determined
   by the query string.
7. **OpenAPI spec + Swagger UI.** Trivial with `express-openapi` or
   similar.

---

## Running the tests

```bash
npm test
```

23 tests, 4 suites:

- `graph.test.ts` — graph construction, edge flattening, path enumeration, synthetic nodes.
- `filters.test.ts` — each filter alone and all three composed.
- `api.test.ts` — HTTP integration through `supertest`.
- `dataset.test.ts` — smoke test against the supplied `data/train-ticket.json`, including the "startsPublic returns zero" observation.
