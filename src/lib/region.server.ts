import "server-only";
import featuresNyc from "@/data/nyc/features.json";
import edgesNyc from "@/data/nyc/edges.json";
import enrichNyc from "@/data/nyc/enrich_meta.json";
import { matchPlaces } from "./match";
import { complexById } from "./region";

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
  /** ACS 5-year, area-weighted over census tracts within 400 m (pipeline/enrich_nyc.py) */
  census?: {
    population: number;
    race: Record<"hispanic" | "white" | "black" | "asian" | "other", number>;
    median_income: number | null;
    foreign_born: number | null;
    commute: Record<"transit" | "car" | "walk" | "bike" | "home" | "other", number> | null;
    /** Came to the U.S. in 2010 or later, and lived in another state or country a year ago (pipeline/build_newcomers.py) */
    newcomers?: Record<"since_2010" | "since_2010_share" | "past_year" | "past_year_share", number>;
  } | null;
  /** 2024 presidential vote shares, area-weighted over election districts within 400 m */
  election_2024?: { harris: number; trump: number; votes: number } | null;
  /** Average entries per hour (index 0 = midnight) and yearly total over the ridership window */
  ridership?: { weekday: number[]; weekend: number[]; annual: number; rank: number; ranked_of: number } | null;
  /** What is around the station, from OpenStreetMap (pipeline/build_places.py). Counts are within 400 m, landmarks within 800 m. */
  places?: {
    counts: Record<PlaceCount, number>;
    landmarks: { name: string; kind: string; m: number }[];
    tallest_m: number | null;
    water_m: number | null;
    tracks: ("elevated" | "open" | "underground")[];
  };
};

export type PlaceCount = "restaurants" | "cafes" | "bars" | "bakeries" | "laundries" | "groceries" | "salons" | "clothes" | "hotels" | "galleries" | "theatres" | "worship" | "playgrounds" | "basketball";

export type EnrichMeta = {
  acs: string;
  ridership_window: { start: string; end: string };
  city: {
    median_income: number;
    foreign_born: number;
    race: Record<"hispanic" | "white" | "black" | "asian", number>;
    transit_commute: number;
    newcomers: Record<"since_2010_share" | "past_year_share", number>;
    harris_2024: number;
  };
};

type Edge = { a: string; b: string; lines: string[] };

const FEATURES: Record<string, Record<string, ComplexFeatures>> = { nyc: featuresNyc as Record<string, ComplexFeatures> };
const EDGES: Record<string, Edge[]> = { nyc: edgesNyc as Edge[] };
const ENRICH: Record<string, EnrichMeta> = { nyc: enrichNyc as EnrichMeta };

export function getEnrichMeta(region: string) {
  return ENRICH[region] ?? null;
}

export function getFeatures(region: string, complexId: string) {
  return FEATURES[region]?.[complexId] ?? null;
}

const sortedCache = new Map<string, number[]>();
/** The share of the region's stations with a smaller value, counting ties as half. `key` names the measure. */
export function shareBelow(region: string, key: string, of: (f: ComplexFeatures) => number | null | undefined, value: number) {
  const id = `${region}:${key}`;
  let all = sortedCache.get(id);
  if (!all) {
    all = Object.values(FEATURES[region] ?? {}).map(of).filter((v) => v != null);
    sortedCache.set(id, all);
  }
  return (all.filter((v) => v < value).length + all.filter((v) => v === value).length / 2) / (all.length || 1);
}

/** How a guessed complex compares with the answer: line, borough, neighborhood. */
export function matchGuess(region: string, guessId: string, answerId: string) {
  const place = (id: string) => ({
    lines: complexById(region, id)?.lines ?? [],
    borough: complexById(region, id)?.borough ?? null,
    neighborhood: getFeatures(region, id)?.neighborhood ?? null,
  });
  return matchPlaces(place(guessId), place(answerId));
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
