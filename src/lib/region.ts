/** Public, client-safe region data: station list for search and the map, route markers. */
import complexesNyc from "@/data/nyc/complexes.json";
import routesNyc from "@/data/nyc/routes.json";
import type { ComplexSummary, RouteMeta } from "./types";
import type { WeatherConfig } from "./weather/sources";

export type RegionConfig = {
  id: string;
  name: string;
  timezone: string;
  center: [number, number];
  gameName: string;
  /** First puzzle date (puzzle #1) */
  epoch: string;
  weather: WeatherConfig;
};

/** Central Park first, then the airports, for when the park has no reading. */
const NYC_STATIONS = [["KNYC", "Central Park"], ["KLGA", "LaGuardia"], ["KJFK", "JFK Airport"]] as const;

export const REGIONS: Record<string, RegionConfig> = {
  nyc: {
    id: "nyc", name: "New York City", timezone: "America/New_York", center: [-73.95, 40.72], gameName: "Next Stop NYC", epoch: "2026-12-01",
    weather: { units: "F", sources: [{ type: "metar", stations: NYC_STATIONS }, { type: "nws", stations: NYC_STATIONS }] },
  },
};

const COMPLEXES: Record<string, ComplexSummary[]> = { nyc: complexesNyc as ComplexSummary[] };
const ROUTES: Record<string, RouteMeta[]> = { nyc: routesNyc as RouteMeta[] };

export function getRegion(id: string) {
  return Object.hasOwn(REGIONS, id) ? REGIONS[id] : null;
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
