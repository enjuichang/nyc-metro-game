import { describe, expect, it } from "vitest";
import { areaAt, inArea } from "./cut";
import { getComplexes } from "./region";

const all = getComplexes("nyc");

describe("areaAt", () => {
  it("starts with the whole city, then halves it with every hint and always keeps the answer", () => {
    for (const answer of all) {
      let before = areaAt(all, answer, 1);
      expect(before.stations).toBe(all.length);
      for (let k = 2; k <= 8; k++) {
        const a = areaAt(all, answer, k);
        expect(inArea(a, answer)).toBe(true);
        expect(a.stations).toBe(all.filter((c) => inArea(a, c)).length);
        expect(Math.abs(a.stations - before.stations / 2)).toBeLessThanOrEqual(1);
        expect(a.west >= before.west && a.east <= before.east && a.south >= before.south && a.north <= before.north).toBe(true);
        before = a;
      }
      expect(before.stations).toBeLessThanOrEqual(5);
    }
  });

  it("gives every station left in a piece the same piece, so the cut doesn't point at the answer", () => {
    for (const k of [3, 5, 8]) {
      const a = areaAt(all, all[7], k);
      for (const c of all.filter((x) => inArea(a, x))) expect(areaAt(all, c, k)).toEqual(a);
    }
  });
});
