import type { GuessMatch } from "./types";

type Place = { lines: string[]; borough: string | null; neighborhood: string | null };

const samePlace = (a: string | null, b: string | null) => a != null && a === b;

/** What a guess has in common with the answer. Names only the guess's own places, so a miss never leaks the answer's. */
export function matchPlaces(guess: Place, answer: Place): GuessMatch {
  return {
    line: guess.lines.some((l) => answer.lines.includes(l)),
    borough: { name: guess.borough, right: samePlace(guess.borough, answer.borough) },
    neighborhood: { name: guess.neighborhood, right: samePlace(guess.neighborhood, answer.neighborhood) },
  };
}
