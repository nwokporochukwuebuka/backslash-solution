import { createApp } from './app';
import { defaultGraphPath, loadGraphFromFile } from './utils/loadGraph';

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

function main() {
  const graphPath = defaultGraphPath();
  console.log(`[startup] loading graph from ${graphPath}`);

  const graph = loadGraphFromFile(graphPath);
  console.log(
    `[startup] loaded ${graph.getAllNodes().length} nodes, ${graph.getAllEdges().length} edges`,
  );

  const app = createApp(graph);
  app.listen(PORT, () => {
    console.log(`[startup] listening on http://localhost:${PORT}`);
    console.log(`[startup] try: curl http://localhost:${PORT}/api/filters`);
  });
}

main();
