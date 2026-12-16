import "server-only";
import featuresNyc from "@/data/nyc/features.json";
import edgesNyc from "@/data/nyc/edges.json";

export type ComplexFeatures = {
  neighborhood: string | null;
  borough: string | null;
  platform_count: number;
  weekday_train_stops: number;
  weekday_train_stops_rank: number;
  headway_min: Record<"8" | "13" | "23", number | null>;
  routes_at_3am: string[];
  terminal_for: string[];
  hourly_trains: number[];
  neighbors: { id: string; lines: string[] }[];
};

type Edge = { a: string; b: string; lines: string[] };

const FEATURES: Record<string, Record<string, ComplexFeatures>> = { nyc: featuresNyc as Record<string, ComplexFeatures> };
const EDGES: Record<string, Edge[]> = { nyc: edgesNyc as Edge[] };

export function getFeatures(region: string, complexId: string) {
  return FEATURES[region]?.[complexId] ?? null;
}

const adjCache = new Map<string, Map<string, string[]>>();
function adjacency(region: string) {
  let adj = adjCache.get(region);
  if (!adj) {
    adj = new Map();
    for (const e of EDGES[region] ?? []) {
      if (!adj.has(e.a)) adj.set(e.a, []);
      if (!adj.has(e.b)) adj.set(e.b, []);
      adj.get(e.a)!.push(e.b);
      adj.get(e.b)!.push(e.a);
    }
    adjCache.set(region, adj);
  }
  return adj;
}

/** Shortest path in stops between two complexes on the network (transfers are free). */
export function stopsApart(region: string, from: string, to: string): number | null {
  if (from === to) return 0;
  const adj = adjacency(region);
  const seen = new Set([from]);
  let frontier = [from];
  let depth = 0;
  while (frontier.length) {
    depth++;
    const next: string[] = [];
    for (const n of frontier) {
      for (const m of adj.get(n) ?? []) {
        if (m === to) return depth;
        if (!seen.has(m)) {
          seen.add(m);
          next.push(m);
        }
      }
    }
    frontier = next;
  }
  return null;
}
