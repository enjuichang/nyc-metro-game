import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LANDMARKS } from "./landmarks";

describe("landmarks", () => {
  it("each has its picture, at the size the map draws it", () => {
    for (const l of LANDMARKS.nyc) {
      const png = readFileSync(`public/art/places/${l.art}.png`);
      expect([l.art, png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([l.art, l.w, l.h]);
    }
    expect(new Set(LANDMARKS.nyc.map((l) => l.art)).size).toBe(LANDMARKS.nyc.length);
  });
});
