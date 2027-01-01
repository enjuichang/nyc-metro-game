/** What the home page's street should look like, and the one shape every weather source must turn its data into. Nothing here knows about a city or a weather service. */
export type Phase = "day" | "golden" | "night";
export type Fall = "none" | "drizzle" | "rain" | "snow" | "mix";
export type Weather = { clouds: "clear" | "some" | "overcast"; fall: Fall; heavy: boolean; thunder: boolean; windy: boolean; fog: boolean };
/** `label` is null when no fresh reading was available: the sky then shows only the time of day. */
export type Sky = Weather & { phase: Phase; label: string | null };

export const CALM: Weather = { clouds: "some", fall: "none", heavy: false, thunder: false, windy: false, fog: false };

/** One weather report in our own terms, whatever service it came from. `at` is in epoch milliseconds. */
export type Reading = { place: string; at: number; tempC: number | null; weather: Weather };

const RAD = Math.PI / 180;

/** Height of the sun in degrees, good to a fraction of a degree. */
export function sunAltitude(at: Date, { lat, lon }: { lat: number; lon: number }): number {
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
export function phaseAt(at: Date, where: { lat: number; lon: number }): Phase {
  const alt = sunAltitude(at, where);
  return alt < -6 ? "night" : alt < 4 ? "golden" : "day";
}

const MAX_AGE_MS = 2 * 3600_000;
/** Stations report at least hourly, so a reading older than two hours means something is wrong. */
export function isFresh(r: Reading, now: Date): boolean {
  return now.getTime() - r.at < MAX_AGE_MS;
}

/** Both speeds in km/h: about 20 mph steady, or strong gusts. */
export function isWindy(speed: number, gust: number): boolean {
  return speed >= 32 || gust >= 45;
}

/** "Central Park now: 34°F, heavy snow, windy" */
export function describe({ place, tempC, weather: w }: Reading, units: "F" | "C"): string {
  const sky = { clear: "clear", some: "partly cloudy", overcast: "cloudy" }[w.clouds];
  const main = w.thunder ? "thunderstorm" : w.fall === "none" ? (w.fog ? "foggy" : sky) : w.fall === "drizzle" ? "light rain" : `${w.heavy ? "heavy " : ""}${w.fall === "mix" ? "sleet" : w.fall}`;
  const temp = tempC == null ? "" : `${Math.round(units === "F" ? tempC * 1.8 + 32 : tempC) || 0}°${units}`;
  return `${place} now: ${[temp, main, w.windy ? "windy" : ""].filter(Boolean).join(", ")}`;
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
