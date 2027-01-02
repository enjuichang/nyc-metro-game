import { describe, expect, it } from "vitest";
import { LADDER_STEPS, pickLadder, STEPS } from "./ladderPick";

const ALL = [...new Set(STEPS.flatMap((s) => [...s.pick, ...s.or]))];
const PHOTOS = ["photo.street_view", "map.satellite", "photo.street_side"];
const SEEDS = Array.from({ length: 40 }, (_, i) => `s${i}`);
const ids = (have: string[], seed: string) => pickLadder(have, seed).map((x) => x.id);

describe("pickLadder", () => {
  it("opens with a photo, alternates photos with facts, and ends with the lines and the next stops", () => {
    for (const s of SEEDS) {
      const l = ids(ALL, s);
      expect(l).toHaveLength(LADDER_STEPS);
      expect([l[0], l[2], l[4]]).toEqual(PHOTOS);
      expect(l.slice(5)).toEqual(["places.landmarks", "give.lines", "give.next_stops"]);
    }
  });

  it("is the same every time for a station and varies between stations", () => {
    expect(ids(ALL, "c014fb3ce")).toEqual(ids(ALL, "c014fb3ce"));
    expect(new Set(SEEDS.map((s) => ids(ALL, s).join())).size).toBeGreaterThan(8);
  });

  it("gives every photo a stand-in, and never shows a hint twice", () => {
    for (const s of SEEDS) {
      const l = pickLadder(ALL, s);
      for (const x of l.filter((x) => PHOTOS.includes(x.id))) expect(x.spare).toBeTruthy();
      const shown = l.flatMap((x) => (x.spare ? [x.id, x.spare] : [x.id]));
      expect(new Set(shown).size).toBe(shown.length);
    }
  });

  it("still has 8 steps without Google photos, and drops steps when there is nothing to show", () => {
    for (const s of SEEDS) expect(ids(ALL.filter((x) => !PHOTOS.includes(x)), s)).toHaveLength(LADDER_STEPS);
    expect(ids(["structure.complex", "give.lines"], "s")).toEqual(["structure.complex", "give.lines"]);
  });
});
