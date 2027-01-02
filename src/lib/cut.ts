/**
 * The search area (daily and duel). Every hint cuts the map in two and keeps the half with the answer.
 *
 * A cut runs halfway between two stations, across the longer side of the piece, so that each half holds the same
 * number of stations. Where it falls depends only on the piece, never on the answer, so a cut tells a player
 * which half to look in and nothing more.
 */
export type Area = { west: number; south: number; east: number; north: number; stations: number };
type Place = { id: string; lat: number; lon: number };

/** Trim a piece to its stations plus some room, so it isn't mostly harbor. Never grows it past where it was cut. */
function fit(a: Area, places: Place[]): Area {
  const xs = places.map((p) => p.lon), ys = places.map((p) => p.lat);
  const [west, east, south, north] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const room = Math.min(Math.max(0.15 * Math.max(east - west, north - south), 0.004), 0.012);
  return { west: Math.max(a.west, west - room), east: Math.min(a.east, east + room), south: Math.max(a.south, south - room), north: Math.min(a.north, north + room), stations: places.length };
}

export const inArea = (a: Area | null | undefined, p: { lat: number; lon: number }) =>
  !a || (p.lon >= a.west && p.lon <= a.east && p.lat >= a.south && p.lat <= a.north);

/** The piece of map left once `hints` hints are open. The first hint comes with the whole city. */
export function areaAt(places: Place[], answer: Place, hints: number): Area {
  let a = fit({ west: -180, south: -90, east: 180, north: 90, stations: 0 }, places);
  let left = places;
  for (let i = 1; i < hints && left.length > 2; i++) {
    const wide = (a.east - a.west) * Math.cos((answer.lat * Math.PI) / 180) >= a.north - a.south;
    const at = (p: Place) => (wide ? p.lon : p.lat);
    const sorted = left.map(at).sort((x, y) => x - y);
    // The gap nearest the middle that has some width, so a cut never runs through a station.
    const middle = sorted.length / 2;
    let split = -1;
    for (let j = 1; j < sorted.length; j++) {
      if (sorted[j] - sorted[j - 1] > 1e-5 && (split < 0 || Math.abs(j - middle) < Math.abs(split - middle))) split = j;
    }
    if (split < 0) break;
    const cut = (sorted[split - 1] + sorted[split]) / 2;
    if (at(answer) > cut) { if (wide) a.west = cut; else a.south = cut; }
    else if (wide) a.east = cut;
    else a.north = cut;
    left = left.filter((p) => inArea(a, p));
    a = fit(a, left);
  }
  return a;
}
