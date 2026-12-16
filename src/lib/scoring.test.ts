import { describe, expect, it } from "vitest";
import { accuracy, dailyScore, duelWrongPenalty, hintMultiplier } from "./scoring";

describe("daily scoring (doc 02 §4 examples)", () => {
  it("exact on hint 2, no wrong guesses = 4500", () => {
    expect(dailyScore({ k: 2, distanceKm: 0, exact: true, wrong: 0 })).toBe(4500);
  });
  it("exact on hint 5 after 1 wrong = 2430", () => {
    expect(dailyScore({ k: 5, distanceKm: 0, exact: true, wrong: 1 })).toBe(2430);
  });
  it("0.8 km miss at hint 8 after 2 wrong ≈ 400", () => {
    const s = dailyScore({ k: 8, distanceKm: 0.8, exact: false, wrong: 2 });
    expect(s).toBeGreaterThan(380);
    expect(s).toBeLessThan(420);
  });
  it("accuracy curve", () => {
    expect(accuracy(0.5, false)).toBeCloseTo(0.61, 2);
    expect(accuracy(2, false)).toBeCloseTo(0.22, 2);
    expect(accuracy(0.1, false, true)).toBeCloseTo(0.845, 3);
  });
  it("rescales multipliers for short ladders", () => {
    expect(hintMultiplier(1, 5)).toBe(1);
    expect(hintMultiplier(5, 5)).toBeCloseTo(0.2);
  });
});

describe("duel penalties (doc 03 §4)", () => {
  // Note: doc 03 says a 0.3 km near miss costs ~130, but its own formula gives 191.
  // We follow the formula; the copy in the doc needs updating.
  it("near miss 191, wild miss ~400", () => {
    expect(duelWrongPenalty(0.3)).toBe(191);
    expect(duelWrongPenalty(10)).toBeGreaterThan(395);
  });
  it("worked example: 1.2 km miss = 286", () => {
    expect(duelWrongPenalty(1.2)).toBe(285); // doc rounds A to 0.38 and gets 286
  });
});
