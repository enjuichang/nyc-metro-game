import { describe as group, expect, it } from "vitest";
import { REGIONS } from "../region";
import { describe, isFresh, phaseAt, previewSky, sunAltitude, type Reading } from "./sky";
import { parseMetar } from "./sources/metar";
import { parseNws } from "./sources/nws";

const at = ([lon, lat]: [number, number]) => ({ lat, lon });
const NYC = at(REGIONS.nyc.center);

group("day and night", () => {
  it("puts the sun on the horizon at published sunrise and sunset times", () => {
    // New York: June 21, 2026, 5:25 am and 8:31 pm EDT; December 21, 2026, 7:17 am and 4:32 pm EST.
    for (const t of ["2026-06-21T09:25Z", "2026-06-22T00:31Z", "2026-12-21T12:17Z", "2026-12-21T21:32Z"]) expect(Math.abs(sunAltitude(new Date(t), NYC) + 0.83)).toBeLessThan(0.5);
    // London: June 21, 2026, 4:43 am and 9:21 pm BST.
    for (const t of ["2026-06-21T03:43Z", "2026-06-21T20:21Z"]) expect(Math.abs(sunAltitude(new Date(t), { lat: 51.507, lon: -0.128 }) + 0.83)).toBeLessThan(0.5);
  });
  it("depends on the city", () => {
    expect(phaseAt(new Date("2027-01-01T17:00Z"), NYC)).toBe("day");
    expect(phaseAt(new Date("2027-01-01T21:40Z"), NYC)).toBe("golden");
    expect(phaseAt(new Date("2027-01-01T23:30Z"), NYC)).toBe("night");
    expect(phaseAt(new Date("2027-01-01T18:00Z"), { lat: 51.507, lon: -0.128 })).toBe("night");
  });
});

group("National Weather Service", () => {
  const read = (textDescription: string, more = {}) => parseNws({ properties: { timestamp: "2027-01-01T15:55:00+00:00", textDescription, ...more } }, "LaGuardia")[0]?.weather;
  it("tells kinds of sky apart", () => {
    expect(read("Clear")).toMatchObject({ clouds: "clear", fall: "none" });
    expect(read("Partly Cloudy")).toMatchObject({ clouds: "some" });
    expect(read("Mostly Cloudy")).toMatchObject({ clouds: "overcast", fall: "none" });
    expect(read("Mostly Clear")).toMatchObject({ clouds: "clear" });
  });
  it("tells kinds of rain and snow apart", () => {
    expect(read("Light Rain")).toMatchObject({ fall: "drizzle", clouds: "overcast" });
    expect(read("Heavy Rain and Fog/Mist")).toMatchObject({ fall: "rain", heavy: true, fog: true });
    expect(read("Snow Showers")).toMatchObject({ fall: "snow" });
    expect(read("Freezing Rain")).toMatchObject({ fall: "mix" });
    expect(read("Thunderstorm")).toMatchObject({ fall: "rain", thunder: true });
    expect(read("", { presentWeather: [{ intensity: "heavy", weather: "snow" }] })).toMatchObject({ fall: "snow", heavy: true });
  });
  it("notices wind by speed or gusts", () => {
    expect(read("Clear", { windSpeed: { value: 15 }, windGust: { value: null } }).windy).toBe(false);
    expect(read("Clear", { windSpeed: { value: 36 } }).windy).toBe(true);
  });
  it("has no reading when the station says nothing about the sky", () => {
    expect(read("", { presentWeather: [], cloudLayers: [] })).toBeUndefined();
  });
});

group("METAR", () => {
  // Real reports from January 1, 2027.
  const paris = { icaoId: "LFPG", obsTime: 1798819200, temp: 7, wspd: 29, wgst: 42, visib: 4.35, wxString: "-RA", cover: "BKN", clouds: [{ cover: "BKN", base: 1600 }] };
  const berlin = { icaoId: "EDDB", obsTime: 1798820400, temp: 4, wspd: 11, visib: "6+", cover: "CAVOK", clouds: [] };
  const park = { icaoId: "KNYC", obsTime: 1798818660, temp: 4.4, wspd: 4, visib: "10+", cover: "SCT", clouds: [{ cover: "SCT", base: 11000 }] };
  const wx = (wxString: string, more = {}) => parseMetar([{ ...berlin, wxString, ...more }], [["EDDB", "Berlin"]])[0].weather;

  it("reads US and European stations, in the order asked for", () => {
    const [a, b, c] = parseMetar([berlin, park, paris], [["LFPG", "Paris"], ["EGLL", "Heathrow"], ["EDDB", "Berlin"], ["KNYC", "Central Park"]]);
    expect(a).toEqual({ place: "Paris", at: 1798819200_000, tempC: 7, weather: { clouds: "overcast", fall: "drizzle", heavy: false, thunder: false, windy: true, fog: false } });
    expect(b.weather).toMatchObject({ clouds: "clear", fall: "none", windy: false });
    expect(c.weather).toMatchObject({ clouds: "some" });
  });
  it("decodes the weather codes", () => {
    expect(wx("RA")).toMatchObject({ fall: "rain", heavy: false });
    expect(wx("+SHRA BR", { visib: 1.5 })).toMatchObject({ fall: "rain", heavy: true, fog: true });
    expect(wx("BR")).toMatchObject({ fall: "none", fog: false });
    expect(wx("FG")).toMatchObject({ fog: true });
    expect(wx("-SN")).toMatchObject({ fall: "snow" });
    expect(wx("-FZRA")).toMatchObject({ fall: "mix" });
    expect(wx("-RASN")).toMatchObject({ fall: "mix" });
    expect(wx("-DZ")).toMatchObject({ fall: "drizzle" });
    expect(wx("-TSRA")).toMatchObject({ fall: "rain", thunder: true });
    expect(wx("VCTS VCSH")).toMatchObject({ fall: "none", thunder: false });
  });
  it("refuses an answer in the wrong shape", () => {
    expect(() => parseMetar({ data: [] }, [["EDDB", "Berlin"]])).toThrow();
    expect(() => parseMetar([{ icaoId: "EDDB", obsTime: "yesterday" }], [["EDDB", "Berlin"]])).toThrow();
  });
});

group("readings", () => {
  const r: Reading = { place: "Paris", at: Date.parse("2027-01-01T14:00Z"), tempC: -1.1, weather: { clouds: "overcast", fall: "snow", heavy: true, thunder: false, windy: true, fog: false } };
  it("are described in the region's units", () => {
    expect(describe(r, "F")).toBe("Paris now: 30°F, heavy snow, windy");
    expect(describe(r, "C")).toBe("Paris now: -1°C, heavy snow, windy");
    expect(describe({ ...r, tempC: -0.2 }, "C")).toContain("now: 0°C");
    expect(describe({ ...r, tempC: null, weather: { ...r.weather, fall: "none", windy: false } }, "C")).toBe("Paris now: cloudy");
  });
  it("go stale after two hours", () => {
    expect(isFresh(r, new Date("2027-01-01T15:30Z"))).toBe(true);
    expect(isFresh(r, new Date("2027-01-01T16:30Z"))).toBe(false);
  });
});

it("previews only known names", () => {
  expect(previewSky({})).toBeNull();
  expect(previewSky({ weather: "constructor" })).toBeNull();
  expect(previewSky({ weather: "snow", time: "night" })).toMatchObject({ fall: "snow", phase: "night" });
});
