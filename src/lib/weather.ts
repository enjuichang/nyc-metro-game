/** Turns a weather reading and the time into what the home page's street should look like. */
export type Phase = "day" | "golden" | "night";
export type Fall = "none" | "drizzle" | "rain" | "snow" | "mix";
export type Weather = { clouds: "clear" | "some" | "overcast"; fall: Fall; heavy: boolean; thunder: boolean; windy: boolean; fog: boolean };
/** `label` is null when no fresh reading was available: the sky then shows only the time of day. */
export type Sky = Weather & { phase: Phase; label: string | null };

export const CALM: Weather = { clouds: "some", fall: "none", heavy: false, thunder: false, windy: false, fog: false };

const NYC = { lat: 40.779, lon: -73.969 };
const RAD = Math.PI / 180;

/** Height of the sun over New York in degrees, good to a fraction of a degree. */
export function sunAltitude(at: Date, { lat, lon } = NYC): number {
  const d = at.getTime() / 86_400_000 - 10957.5; // days since noon UTC, January 1, 2000
  const g = (357.529 + 0.98560028 * d) * RAD;
  const ecl = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const tilt = 23.439 * RAD;
  const ra = Math.atan2(Math.cos(tilt) * Math.sin(ecl), Math.cos(ecl));
  const dec = Math.asin(Math.sin(tilt) * Math.sin(ecl));
  const hour = ((18.697374558 + 24.06570982441908 * d) * 15 + lon) * RAD - ra;
  return Math.asin(Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(hour)) / RAD;
}

/** Night starts at civil dusk, when the street lights are on. Golden hour is the low sun around sunrise and sunset. */
export function phaseAt(at: Date): Phase {
  const alt = sunAltitude(at);
  return alt < -6 ? "night" : alt < 4 ? "golden" : "day";
}

/** The parts of a National Weather Service observation we read. Any of them can be missing. */
export type Observation = {
  timestamp?: string | null;
  textDescription?: string | null;
  temperature?: { value?: number | null } | null;
  windSpeed?: { value?: number | null } | null;
  windGust?: { value?: number | null } | null;
  presentWeather?: { intensity?: string | null; weather?: string | null }[] | null;
  cloudLayers?: { amount?: string | null }[] | null;
};

const MAX_AGE_MS = 2 * 3600_000;
/** Stations report hourly. Anything older than two hours, or with nothing to say about the sky, is no use. */
export function isFresh(o: Observation, now: Date): boolean {
  const age = now.getTime() - Date.parse(o.timestamp ?? "");
  return age < MAX_AGE_MS && Boolean(o.textDescription || o.cloudLayers?.length || o.presentWeather?.length);
}

export function readObservation(o: Observation): Weather {
  const now = o.presentWeather ?? [];
  const text = [o.textDescription, ...now.map((w) => w.weather)].join(" ").toLowerCase().replaceAll("_", " ");
  const has = (re: RegExp) => re.test(text);
  const heavy = now.some((w) => w.intensity === "heavy") || has(/heavy/);
  const light = !heavy && (now.some((w) => w.intensity === "light") || has(/light/));

  const thunder = has(/thunder/);
  const icy = has(/freezing (rain|drizzle)|ice pellets|sleet|hail/);
  const snow = has(/snow/);
  const rain = has(/rain|drizzle|showers|unknown precip/) || thunder;
  const wet = has(/rain|drizzle/);
  const fall: Fall = icy || (snow && wet) ? "mix" : snow ? "snow" : rain ? (light || (!has(/rain/) && has(/drizzle/)) ? "drizzle" : "rain") : "none";

  const layers = (o.cloudLayers ?? []).map((l) => l.amount);
  const clouds = fall !== "none" || layers.some((a) => a === "OVC" || a === "BKN" || a === "VV") || has(/overcast|mostly cloudy|^cloudy/) ? "overcast"
    : layers.some((a) => a === "SCT") || has(/partly/) ? "some" : "clear";

  // km/h. The Weather Service calls it windy from about 20 mph, or in strong gusts.
  const windy = (o.windSpeed?.value ?? 0) >= 32 || (o.windGust?.value ?? 0) >= 45 || has(/windy|breezy|squall|blowing/);
  return { clouds, fall, heavy, thunder, windy, fog: has(/fog|mist|haze|smoke/) };
}

/** "34°F, light snow" */
export function describe(o: Observation): string {
  const c = o.temperature?.value;
  const text = (o.textDescription ?? "").trim().toLowerCase();
  return [c == null ? "" : `${Math.round(c * 1.8 + 32)}°F`, text].filter(Boolean).join(", ");
}

const PREVIEWS: Record<string, Partial<Weather>> = {
  clear: { clouds: "clear" },
  partly: {},
  cloudy: { clouds: "overcast" },
  drizzle: { clouds: "overcast", fall: "drizzle" },
  rain: { clouds: "overcast", fall: "rain" },
  storm: { clouds: "overcast", fall: "rain", heavy: true, thunder: true, windy: true },
  snow: { clouds: "overcast", fall: "snow" },
  blizzard: { clouds: "overcast", fall: "snow", heavy: true, windy: true },
  sleet: { clouds: "overcast", fall: "mix" },
  windy: { windy: true },
  fog: { clouds: "overcast", fog: true },
};
const PHASES: Record<string, Phase> = { day: "day", sunset: "golden", night: "night" };

/** A made-up sky for looking at the art, from `?weather=` and `?time=`. Null when neither is given. */
export function previewSky(q: Record<string, string | string[] | undefined>): Sky | null {
  const weather = typeof q.weather === "string" && Object.hasOwn(PREVIEWS, q.weather) ? q.weather : null;
  const time = typeof q.time === "string" && Object.hasOwn(PHASES, q.time) ? q.time : null;
  if (!weather && !time) return null;
  return { ...CALM, ...PREVIEWS[weather ?? "partly"], phase: PHASES[time ?? "day"], label: `Preview: ${weather ?? "partly"}, ${time ?? "day"}` };
}
