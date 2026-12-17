import { describe, expect, it } from "vitest";
import { updateRating } from "./glicko2";

describe("Glicko-2", () => {
  it("matches the worked example in Glickman's paper", () => {
    const r = updateRating({ rating: 1500, rd: 200, vol: 0.06 }, [
      { opp: { rating: 1400, rd: 30, vol: 0.06 }, score: 1 },
      { opp: { rating: 1550, rd: 100, vol: 0.06 }, score: 0 },
      { opp: { rating: 1700, rd: 300, vol: 0.06 }, score: 0 },
    ]);
    expect(r.rating).toBeCloseTo(1464.06, 1);
    expect(r.rd).toBeCloseTo(151.52, 1);
    expect(r.vol).toBeCloseTo(0.05999, 4);
  });
  it("a win against an equal opponent raises the rating", () => {
    const p = { rating: 1500, rd: 350, vol: 0.06 };
    expect(updateRating(p, [{ opp: p, score: 1 }]).rating).toBeGreaterThan(1500);
    expect(updateRating(p, [{ opp: p, score: 0.5 }]).rating).toBeCloseTo(1500, 5);
  });
});
