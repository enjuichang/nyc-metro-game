/** Public, client-safe region data: station list for search and the map, route markers. */
import complexesNyc from "@/data/nyc/complexes.json";
import routesNyc from "@/data/nyc/routes.json";
import type { ComplexSummary, RouteMeta } from "./types";

export type RegionConfig = {
  id: string;
  name: string;
  timezone: string;
  center: [number, number];
  gameName: string;
  /** First puzzle date (puzzle #1) */
  epoch: string;
};

export const REGIONS: Record<string, RegionConfig> = {
  nyc: { id: "nyc", name: "New York City", timezone: "America/New_York", center: [-73.95, 40.72], gameName: "Next Stop NYC", epoch: "2026-12-01" },
};

const COMPLEXES: Record<string, ComplexSummary[]> = { nyc: complexesNyc as ComplexSummary[] };
const ROUTES: Record<string, RouteMeta[]> = { nyc: routesNyc as RouteMeta[] };

export function getRegion(id: string) {
  return REGIONS[id] ?? null;
}
export function getComplexes(region: string) {
  return COMPLEXES[region] ?? [];
}
export function getRoutes(region: string) {
  return ROUTES[region] ?? [];
}
export function complexById(region: string, id: string) {
  return getComplexes(region).find((c) => c.id === id) ?? null;
}
