import fs from "fs";
import path from "path";
import { Graph } from "../graph/Graph";
import { RawGraph } from "../types";

export function loadGraphFromFile(filePath: string): Graph {
  const absolute = path.resolve(filePath);
  const raw = fs.readFileSync(absolute, "utf-8");
  const parsed = JSON.parse(raw) as RawGraph;
  return new Graph(parsed);
}

/** Default path used by the server — can be overridden via GRAPH_DATA env var. */
export function defaultGraphPath(): string {
  return (
    process.env.GRAPH_DATA ??
    path.resolve(__dirname, "..", "..", "data", "train-ticket.json")
  );
}
