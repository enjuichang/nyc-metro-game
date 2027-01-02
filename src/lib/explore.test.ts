import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { readFileSync } from "node:fs";
import { getComplexes } from "./region";
import { METRICS, binLabels, binOf, cellAt, gridBins, meets, metricById, type Filter, type StatGrid } from "./explore";
import { exploreData } from "./explore.server";

const data = exploreData("nyc")!;
const count = (filters: Filter[]) => Object.values(data.stations).filter((s) => meets(s, filters)).length;

describe("explore map", () => {
  it("has a figure for nearly every station on every measure", () => {
    const all = Object.values(data.stations);
    expect(all).toHaveLength(423);
    for (const m of METRICS) expect([m.id, all.filter((s) => s.values[m.id] != null).length > 415]).toEqual([m.id, true]);
  });

  it("applies filters together, and both ends of a range", () => {
    const min: Filter = { metric: "foreign_share", op: "min", value: 50 }, max: Filter = { metric: "income", op: "max", value: 60_000 };
    expect(count([])).toBe(423);
    expect(count([min, max])).toBeGreaterThan(0);
    expect(count([min, max])).toBeLessThan(Math.min(count([min]), count([max])));
    const at = { neighborhood: null, values: { income: 60_000 } };
    expect(meets(at, [max, { ...max, op: "min" }])).toBe(true);
  });

  it("colors the land to match the stations on it", () => {
    const grid: StatGrid = JSON.parse(readFileSync("public/maps/nyc-stats.json", "utf8"));
    const m = metricById("income");
    const near = getComplexes("nyc").flatMap((c) => {
      const i = cellAt(grid, c.lon, c.lat), here = data.stations[c.id].values.income, land = grid.values.income[i];
      return here == null || land == null ? [] : [Math.abs(land - here) / here];
    });
    expect(near.length).toBeGreaterThan(400);
    expect(near.filter((d) => d < 0.15).length / near.length).toBeGreaterThan(0.9);

    const rich = gridBins(grid, m, [{ metric: "income", op: "min", value: 150_000 }], "Queens")!;
    expect(new Set(rich)).toEqual(new Set([null, 4]));
    expect(rich.every((b, i) => b == null || grid.boroughs[grid.borough[i]] === "Queens")).toBe(true);
    expect(gridBins(grid, metricById("riders"), [], "")).toBeNull();
  });

  it("ignores an empty box, and leaves out stations with no figure", () => {
    const none = { neighborhood: null, values: { income: null } };
    expect(meets(none, [{ metric: "income", op: "max", value: NaN }])).toBe(true);
    expect(meets(none, [{ metric: "income", op: "max", value: 999_999 }])).toBe(false);
  });

  it("puts a value on a break in the color that names it", () => {
    const m = metricById("foreign_share");
    expect([19, 20, 50].map((v) => binLabels(m)[binOf(m, v)])).toEqual(["Under 20%", "20% to 30%", "50% or more"]);
  });
});
