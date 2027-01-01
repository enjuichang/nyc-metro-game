import "server-only";
import { cacheLife } from "next/cache";
import { CALM, describe, isFresh, phaseAt, readObservation, type Observation, type Sky, type Weather } from "./weather";

/** Central Park first, then the airports, for the hours when the park's reading is missing or late. */
const STATIONS = [["KNYC", "Central Park"], ["KLGA", "LaGuardia"], ["KJFK", "JFK Airport"]] as const;

async function latest(station: string): Promise<Observation | null> {
  try {
    const res = await fetch(`https://api.weather.gov/stations/${station}/observations/latest`, {
      headers: { "User-Agent": "next-stop-game", Accept: "application/geo+json" },
      signal: AbortSignal.timeout(2500),
    });
    return res.ok ? ((await res.json()) as { properties?: Observation }).properties ?? null : null;
  } catch {
    return null;
  }
}

/** One reading shared by every visitor and refreshed about every five minutes, so traffic never reaches the Weather Service. */
async function reading(): Promise<{ weather: Weather; label: string } | null> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 1800 });
  for (const [id, place] of STATIONS) {
    const o = await latest(id);
    if (o && isFresh(o, new Date())) return { weather: readObservation(o), label: `${place} now: ${describe(o)}` };
  }
  return null;
}

export async function currentSky(): Promise<Sky> {
  const r = await reading();
  return { ...(r?.weather ?? CALM), label: r?.label ?? null, phase: phaseAt(new Date()) };
}
