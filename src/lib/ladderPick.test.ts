import { describe, expect, it } from "vitest";
import { LADDER_STEPS, pickLadder, type Candidate } from "./ladderPick";
import type { HintCategory } from "./types";

const c = (id: string, category: HintCategory, tier: number): Candidate<string> => ({ id, category, tier, value: id });

const ALL = [
  c("census.race_ethnicity", "demographic", 1),
  c("census.income", "socioeconomic", 1.5),
  c("census.foreign_born", "demographic", 2),
  c("census.commute_mode", "socioeconomic", 2),
  c("election.pres_2024", "civic", 2),
  c("service.hourly_curve", "transit_stats", 2),
  c("service.busyness_rank", "transit_stats", 3),
  c("service.headways", "transit_stats", 3),
  c("ridership.hourly_curve", "transit_stats", 3),
  c("ridership.rank", "transit_stats", 3),
  c("service.late_night", "transit_structure", 4),
  c("structure.complex", "transit_structure", 5),
  c("geo.from_anchor", "built_env", 6),
  c("give.borough_neighborhood", "giveaway", 7),
  c("give.lines_adjacent", "giveaway", 8),
];

const noRepeats = (xs: Candidate<string>[]) => xs.every((x, i) => i === 0 || x.category !== xs[i - 1].category);

describe("pickLadder", () => {
  it("has 8 steps, giveaways last, one hint per category", () => {
    for (const seed of ["c014fb3ce", "c01592d51", "c01eebb18", "x", "y", "z"]) {
      const l = pickLadder(ALL, seed);
      expect(l).toHaveLength(LADDER_STEPS);
      expect(l.slice(-2).map((x) => x.id)).toEqual(["give.borough_neighborhood", "give.lines_adjacent"]);
      const cats = l.slice(0, -2).map((x) => x.category);
      expect(new Set(cats).size).toBe(cats.length);
      expect(l.slice(0, -2).map((x) => x.tier)).toEqual([...l.slice(0, -2).map((x) => x.tier)].sort((a, b) => a - b));
    }
  });

  it("is deterministic per station and varies across stations", () => {
    expect(pickLadder(ALL, "c014fb3ce").map((x) => x.id)).toEqual(pickLadder(ALL, "c014fb3ce").map((x) => x.id));
    const variants = new Set(Array.from({ length: 40 }, (_, i) => pickLadder(ALL, `s${i}`).map((x) => x.id).join()));
    expect(variants.size).toBeGreaterThan(3);
  });

  it("without census or election data, fills from the hardest left and avoids back-to-back categories", () => {
    const old = ALL.filter((x) => !x.id.startsWith("census.") && !x.id.startsWith("election."));
    for (const seed of ["a", "b", "c", "d"]) {
      const l = pickLadder(old, seed);
      expect(l).toHaveLength(LADDER_STEPS);
      expect(l.at(-1)!.id).toBe("give.lines_adjacent");
      expect(noRepeats(l.slice(0, -2))).toBe(true);
    }
  });

  it("always includes both images, near the end, and still varies the other hints", () => {
    const withImages = [...ALL, { ...c("map.satellite", "built_env", 5.5), pinned: true }, { ...c("photo.street_view", "visual", 6), pinned: true }];
    const others = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const ids = pickLadder(withImages, `s${i}`).map((x) => x.id);
      expect(ids).toHaveLength(LADDER_STEPS);
      expect(ids.slice(4)).toEqual(["map.satellite", "photo.street_view", "give.borough_neighborhood", "give.lines_adjacent"]);
      ids.slice(0, 4).forEach((x) => others.add(x.split(".")[0]));
    }
    expect([...others].sort()).toEqual(["census", "election", "ridership", "service", "structure"]);
  });

  it("returns fewer steps when few hints exist, giveaways still last", () => {
    const l = pickLadder([c("geo.from_anchor", "built_env", 6), c("give.lines_adjacent", "giveaway", 8)], "s");
    expect(l.map((x) => x.id)).toEqual(["geo.from_anchor", "give.lines_adjacent"]);
  });
});
