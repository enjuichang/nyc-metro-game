import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import known from "@/data/nyc/known.json";
import { knownIcon } from "./known";
import { getComplexes } from "./region";

describe("what stations are known for", () => {
  const icons = readdirSync("public/art/known").map((f) => f.replace(".png", ""));

  it("covers every station, and nothing else", () => {
    expect(Object.keys(known).sort()).toEqual(getComplexes("nyc").map((c) => c.id).sort());
  });
  it("has a picture for each one, and no spare pictures", () => {
    const used = getComplexes("nyc").map((c) => knownIcon("nyc", c.id));
    expect([...new Set(used)].sort()).toEqual(icons.sort());
    for (const i of icons) { const png = readFileSync(`public/art/known/${i}.png`); expect([i, png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([i, 136, 34]); }
  });
});
