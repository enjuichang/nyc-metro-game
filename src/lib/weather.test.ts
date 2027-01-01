import { describe as group, expect, it } from "vitest";
import { describe, isFresh, phaseAt, previewSky, readObservation, sunAltitude } from "./weather";

group("day and night in New York", () => {
  it("puts the sun on the horizon at published sunrise and sunset times", () => {
    // New York, June 21, 2026: sunrise 5:25 am, sunset 8:31 pm EDT. December 21, 2026: 7:17 am, 4:32 pm EST.
    for (const t of ["2026-06-21T09:25Z", "2026-06-22T00:31Z", "2026-12-21T12:17Z", "2026-12-21T21:32Z"]) expect(Math.abs(sunAltitude(new Date(t)) + 0.83)).toBeLessThan(0.5);
  });
  it("names the phases", () => {
    expect(phaseAt(new Date("2027-01-01T17:00Z"))).toBe("day");
    expect(phaseAt(new Date("2027-01-01T21:40Z"))).toBe("golden");
    expect(phaseAt(new Date("2027-01-01T23:30Z"))).toBe("night");
  });
});

group("reading the weather", () => {
  const read = (textDescription: string, more = {}) => readObservation({ textDescription, ...more });
  it("tells kinds of sky apart", () => {
    expect(read("Clear")).toMatchObject({ clouds: "clear", fall: "none" });
    expect(read("Partly Cloudy")).toMatchObject({ clouds: "some" });
    expect(read("Mostly Cloudy")).toMatchObject({ clouds: "overcast", fall: "none" });
    expect(read("Cloudy")).toMatchObject({ clouds: "overcast" });
    expect(read("Mostly Clear")).toMatchObject({ clouds: "clear" });
  });
  it("tells kinds of rain and snow apart", () => {
    expect(read("Light Rain")).toMatchObject({ fall: "drizzle", clouds: "overcast" });
    expect(read("Rain")).toMatchObject({ fall: "rain", heavy: false });
    expect(read("Heavy Rain and Fog/Mist")).toMatchObject({ fall: "rain", heavy: true, fog: true });
    expect(read("Light Snow")).toMatchObject({ fall: "snow" });
    expect(read("Snow Showers")).toMatchObject({ fall: "snow" });
    expect(read("Freezing Rain")).toMatchObject({ fall: "mix" });
    expect(read("Rain and Snow")).toMatchObject({ fall: "mix" });
    expect(read("Thunderstorm")).toMatchObject({ fall: "rain", thunder: true });
    expect(read("", { presentWeather: [{ intensity: "heavy", weather: "snow" }] })).toMatchObject({ fall: "snow", heavy: true });
  });
  it("notices wind by speed or gusts", () => {
    expect(read("Clear", { windSpeed: { value: 15 }, windGust: { value: null } }).windy).toBe(false);
    expect(read("Clear", { windSpeed: { value: 36 } }).windy).toBe(true);
    expect(read("Clear", { windSpeed: { value: 20 }, windGust: { value: 50 } }).windy).toBe(true);
  });
  it("describes it in Fahrenheit, with or without a temperature", () => {
    expect(describe({ textDescription: "Light Snow", temperature: { value: -1.1 } })).toBe("30°F, light snow");
    expect(describe({ textDescription: "Clear", temperature: { value: null } })).toBe("clear");
  });
  it("skips stale and empty readings", () => {
    const now = new Date("2027-01-01T15:00Z");
    expect(isFresh({ timestamp: "2027-01-01T13:51Z", textDescription: "Clear" }, now)).toBe(true);
    expect(isFresh({ timestamp: "2027-01-01T11:51Z", textDescription: "Clear" }, now)).toBe(false);
    expect(isFresh({ timestamp: "2027-01-01T14:51Z", textDescription: "" }, now)).toBe(false);
    expect(isFresh({}, now)).toBe(false);
  });
  it("previews only known names", () => {
    expect(previewSky({})).toBeNull();
    expect(previewSky({ weather: "constructor" })).toBeNull();
    expect(previewSky({ weather: "snow", time: "night" })).toMatchObject({ fall: "snow", phase: "night" });
  });
});
