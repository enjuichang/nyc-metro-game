import { describe, expect, it } from "vitest";
import { matchPlaces } from "./match";

const answer = { lines: ["A", "C"], borough: "Brooklyn", neighborhood: "Bedford-Stuyvesant (West)" };

describe("matchPlaces", () => {
  it("reports each part separately", () => {
    expect(matchPlaces({ lines: ["C", "E"], borough: "Manhattan", neighborhood: "Chelsea" }, answer)).toEqual({
      line: true,
      borough: { name: "Manhattan", right: false },
      neighborhood: { name: "Chelsea", right: false },
    });
    expect(matchPlaces({ lines: ["G"], borough: "Brooklyn", neighborhood: "Bedford-Stuyvesant (West)" }, answer)).toEqual({
      line: false,
      borough: { name: "Brooklyn", right: true },
      neighborhood: { name: "Bedford-Stuyvesant (West)", right: true },
    });
  });

  it("never leaks the answer's places on a miss", () => {
    const json = JSON.stringify(matchPlaces({ lines: ["7"], borough: "Queens", neighborhood: "Flushing" }, answer));
    expect(json).not.toContain("Brooklyn");
    expect(json).not.toContain("Bedford");
  });

  it("does not treat two unknown places as a match", () => {
    const unknown = { lines: ["A"], borough: null, neighborhood: null };
    const m = matchPlaces(unknown, unknown);
    expect(m.borough.right).toBe(false);
    expect(m.neighborhood.right).toBe(false);
  });
});
