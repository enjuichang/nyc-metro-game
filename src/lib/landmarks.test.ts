import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LANDMARKS } from "./landmarks";

describe("landmarks", () => {
  it("each has its picture, at the size the map draws it", () => {
    for (const l of LANDMARKS.nyc) {
      const sizes = [l.art, `${l.art}-s`].flatMap((f) => { const png = readFileSync(`public/art/places/${f}.png`); return [png.readUInt32BE(16), png.readUInt32BE(20)]; });
      expect([l.art, ...sizes]).toEqual([l.art, ...l.size]);
    }
    expect(new Set(LANDMARKS.nyc.map((l) => l.art)).size).toBe(LANDMARKS.nyc.length);
  });
});
