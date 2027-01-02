import knownNyc from "@/data/nyc/known.json";

/**
 * What each station is known for: an icon (public/art/known, drawn by pipeline/build_station_icons.py) and a line of text.
 * It's the same every day. Before a guess players only see the icon, because the text could name a landmark from a hint.
 */
const KNOWN: Record<string, Record<string, string[]>> = { nyc: knownNyc };

export function knownFor(region: string, id: string): { icon: string; text: string } | null {
  const k = KNOWN[region]?.[id];
  return k ? { icon: k[0], text: k[1] } : null;
}
