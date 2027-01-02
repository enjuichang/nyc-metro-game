import knownNyc from "@/data/nyc/known.json";

/**
 * The icon for what each station is known for (public/art/known, drawn by pipeline/build_station_icons.py). It's the same
 * every day. Players only see it once they've guessed the station, so it can't help them match a hint to a place.
 */
const KNOWN: Record<string, Record<string, string>> = { nyc: knownNyc };

export const knownIcon = (region: string, id: string): string | null => KNOWN[region]?.[id] ?? null;
