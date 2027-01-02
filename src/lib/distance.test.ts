import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { guess, newAttempt, view } from "./engine";
import { dailyPuzzle } from "./daily";
import { getComplexes } from "./region";

describe("distance", () => {
  it("stays on the server until the round is over", () => {
    let s = newAttempt("nyc", "2027-01-02");
    const wrong = getComplexes("nyc").filter((c) => c.id !== dailyPuzzle("nyc", "2027-01-02").answerId).slice(0, 3);
    s = guess(s, wrong[0].id);
    expect(JSON.stringify(view(s))).not.toContain("distanceKm");
    for (const w of wrong.slice(1)) s = guess(s, w.id);
    expect(view(s).finished).toBe(true);
    expect(view(s).guesses[0].distanceKm).toBeGreaterThan(0);
  });
});
