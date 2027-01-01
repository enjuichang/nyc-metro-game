import "server-only";
import { cacheLife } from "next/cache";
import { getRegion, type RegionConfig } from "../region";
import { CALM, describe, isFresh, phaseAt, type Reading, type Sky } from "./sky";
import { SOURCES, type WeatherConfig } from "./sources";

/** The first fresh reading from the region's sources, in the order its config lists them. */
export async function firstFresh(config: WeatherConfig): Promise<Reading | null> {
  for (const { type, stations } of config.sources) {
    // A source that is down, slow or has changed its format counts as having no reading.
    const readings = await SOURCES[type](stations, AbortSignal.timeout(2500)).catch((e) => (console.warn(`weather: ${type} failed`, e), []));
    const fresh = readings.find((r) => isFresh(r, new Date()));
    if (fresh) return fresh;
  }
  return null;
}

/** One reading per city, shared by every visitor and refreshed about every five minutes, so traffic never reaches the sources. */
async function reading(region: string): Promise<Reading | null> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 1800 });
  const config = getRegion(region)?.weather;
  return config ? firstFresh(config) : null;
}

export async function currentSky({ id, center: [lon, lat], weather: config }: RegionConfig): Promise<Sky> {
  const r = await reading(id);
  return { ...(r?.weather ?? CALM), label: r && describe(r, config.units), phase: phaseAt(new Date(), { lat, lon }) };
}
