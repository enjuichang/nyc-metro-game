import { z } from "zod";
import { isWindy, type Fall, type Reading, type Weather } from "../sky";
import type { Station } from "./index";

/** The US National Weather Service. United States only, no key needed. Speeds are in km/h. */
const Value = z.object({ value: z.number().nullish() }).nullish();
const Observation = z.object({
  properties: z.object({
    timestamp: z.string(),
    textDescription: z.string().nullish(),
    temperature: Value,
    windSpeed: Value,
    windGust: Value,
    presentWeather: z.array(z.object({ intensity: z.string().nullish(), weather: z.string().nullish() })).nullish(),
    cloudLayers: z.array(z.object({ amount: z.string().nullish() })).nullish(),
  }),
});
type Properties = z.infer<typeof Observation>["properties"];

/** Null when the station said nothing about the sky. */
function toWeather(o: Properties): Weather | null {
  const now = o.presentWeather ?? [];
  const layers = (o.cloudLayers ?? []).map((l) => l.amount);
  if (!o.textDescription && !now.length && !layers.length) return null;
  const text = [o.textDescription, ...now.map((w) => w.weather)].join(" ").toLowerCase().replaceAll("_", " ");
  const has = (re: RegExp) => re.test(text);
  const heavy = now.some((w) => w.intensity === "heavy") || has(/heavy/);
  const light = !heavy && (now.some((w) => w.intensity === "light") || has(/light/));

  const thunder = has(/thunder/);
  const icy = has(/freezing (rain|drizzle)|ice pellets|sleet|hail/);
  const snow = has(/snow/);
  const rain = has(/rain|drizzle|showers|unknown precip/) || thunder;
  const wet = has(/rain|drizzle/);
  const fall: Fall = icy || (snow && wet) ? "mix" : snow ? "snow" : rain ? ((light && !thunder) || (!has(/rain/) && has(/drizzle/)) ? "drizzle" : "rain") : "none";

  const clouds = fall !== "none" || layers.some((a) => a === "OVC" || a === "BKN" || a === "VV") || has(/overcast|mostly cloudy|^cloudy/) ? "overcast"
    : layers.some((a) => a === "SCT") || has(/partly/) ? "some" : "clear";
  return { clouds, fall, heavy: heavy && fall !== "none", thunder, windy: isWindy(o.windSpeed?.value ?? 0, o.windGust?.value ?? 0), fog: has(/fog|mist|haze|smoke/) };
}

export function parseNws(json: unknown, place: string): Reading[] {
  const o = Observation.parse(json).properties;
  const weather = toWeather(o);
  return weather ? [{ place, at: Date.parse(o.timestamp), tempC: o.temperature?.value ?? null, weather }] : [];
}

export async function nws(stations: readonly Station[], signal: AbortSignal): Promise<Reading[]> {
  const all = await Promise.allSettled(stations.map(async ([id, place]) => {
    const res = await fetch(`https://api.weather.gov/stations/${id}/observations/latest`, { headers: { "User-Agent": "next-stop-game", Accept: "application/geo+json" }, signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parseNws(await res.json(), place);
  }));
  if (all.every((r) => r.status === "rejected")) throw (all[0] as PromiseRejectedResult).reason;
  return all.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
}
