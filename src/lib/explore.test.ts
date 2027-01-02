import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { METRICS, binLabels, binOf, meets, metricById, type Filter } from "./explore";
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
