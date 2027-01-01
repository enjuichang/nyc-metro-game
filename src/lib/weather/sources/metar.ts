import { z } from "zod";
import { isWindy, type Fall, type Reading, type Weather } from "../sky";
import type { Station } from "./index";

/** Airport and city reports from nearly everywhere in the world, by way of the US Aviation Weather Center. No key needed. Speeds are in knots. */
const Report = z.object({
  icaoId: z.string(),
  obsTime: z.number(),
  temp: z.number().nullish(),
  wspd: z.number().nullish(),
  wgst: z.number().nullish(),
  visib: z.union([z.number(), z.string()]).nullish(),
  wxString: z.string().nullish(),
  cover: z.string().nullish(),
  clouds: z.array(z.object({ cover: z.string() })).nullish(),
});
type Report = z.infer<typeof Report>;
const KNOT = 1.852;

/** Null when the station said nothing about the sky. Codes: https://www.weather.gov/media/wrh/mesowest/metar_decode_key.pdf */
function toWeather(r: Report): Weather | null {
  const covers = [r.cover, ...(r.clouds ?? []).map((c) => c.cover)].filter(Boolean);
  // "VC" means nearby, not here.
  const codes = (r.wxString ?? "").split(/\s+/).filter((c) => c && !c.startsWith("VC"));
  if (!covers.length && !codes.length) return null;
  const has = (re: RegExp) => codes.some((c) => re.test(c));

  const thunder = has(/TS/);
  const snow = has(/SN|SG/);
  const rain = has(/RA|DZ|UP/) || (thunder && !snow);
  const icy = has(/FZ(RA|DZ)|PL|GR|GS/);
  const wet = codes.filter((c) => /RA|DZ|UP/.test(c));
  const gentle = wet.length > 0 && wet.every((c) => c.startsWith("-") || /DZ/.test(c));
  const fall: Fall = icy || (snow && wet.length > 0) ? "mix" : snow ? "snow" : rain ? (gentle && !thunder ? "drizzle" : "rain") : "none";

  const miles = r.visib == null ? Infinity : parseFloat(String(r.visib));
  return {
    clouds: fall !== "none" || covers.some((c) => /BKN|OVC|OVX|VV/.test(c!)) ? "overcast" : covers.includes("SCT") ? "some" : "clear",
    fall,
    heavy: fall !== "none" && has(/^\+/),
    thunder,
    windy: isWindy((r.wspd ?? 0) * KNOT, (r.wgst ?? 0) * KNOT),
    fog: has(/FG/) || (has(/BR|HZ|FU/) && miles < 3),
  };
}

export function parseMetar(json: unknown, stations: readonly Station[]): Reading[] {
  const reports = z.array(Report).parse(json);
  return stations.flatMap(([id, place]) => {
    const r = reports.find((x) => x.icaoId === id);
    const weather = r && toWeather(r);
    return weather ? [{ place, at: r.obsTime * 1000, tempC: r.temp ?? null, weather }] : [];
  });
}

export async function metar(stations: readonly Station[], signal: AbortSignal): Promise<Reading[]> {
  const res = await fetch(`https://aviationweather.gov/api/site/metar?format=json&ids=${stations.map(([id]) => id).join(",")}`, { headers: { "User-Agent": "next-stop-game" }, signal });
  if (res.status === 204) return []; // no reports
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseMetar(await res.json(), stations);
}
