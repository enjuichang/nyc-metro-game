import "server-only";
import type { AttemptState } from "./attempt";
import { areaAt } from "./cut";
import { dailyPuzzle } from "./daily";
import { bearingDeg, compass, distanceKm } from "./geo";
import { withOriginals } from "./photos";
import { complexById, getComplexes, getRegion } from "./region";
import { matchGuess, stopsApart } from "./region.server";
import { DAILY, dailyScore, hintMultiplier } from "./scoring";
import type { DailyView, GuessFeedback } from "./types";

export class GameError extends Error {
  constructor(public code: string, public status = 400) {
    super(code);
  }
}

export function newAttempt(region: string, date: string): AttemptState {
  return { v: 1, r: region, d: date, k: 1, g: [], f: false, s: Date.now() };
}

export function feedback(region: string, answerId: string, guessId: string): GuessFeedback & { distanceKm: number } {
  const a = complexById(region, answerId)!;
  const g = complexById(region, guessId);
  if (!g) throw new GameError("unknown_station");
  return {
    complexId: g.id,
    name: g.name,
    correct: g.id === a.id,
    distanceKm: Math.round(distanceKm(g.lat, g.lon, a.lat, a.lon) * 100) / 100,
    bearingDeg: Math.round(bearingDeg(g.lat, g.lon, a.lat, a.lon)),
    compass: compass(bearingDeg(g.lat, g.lon, a.lat, a.lon)),
    stopsAway: stopsApart(region, g.id, a.id),
    match: matchGuess(region, g.id, a.id),
  };
}

export function reveal(state: AttemptState): AttemptState {
  const p = dailyPuzzle(state.r, state.d);
  if (state.f) throw new GameError("finished");
  if (state.k >= p.ladder.length) throw new GameError("no_more_hints");
  return { ...state, k: state.k + 1 };
}

export function guess(state: AttemptState, complexId: string): AttemptState {
  if (state.f) throw new GameError("finished");
  if (state.g.includes(complexId)) throw new GameError("already_guessed");
  const p = dailyPuzzle(state.r, state.d);
  const fb = feedback(state.r, p.answerId, complexId);
  const g = [...state.g, complexId];
  if (fb.correct) return { ...state, g, f: true, e: Date.now() };
  const outOfAttempts = g.length >= DAILY.maxAttempts;
  const outOfHints = state.k >= p.ladder.length;
  if (outOfAttempts || outOfHints) return { ...state, g, f: true, e: Date.now() };
  // A wrong guess opens the next hint automatically (doc 02 §2).
  return { ...state, g, k: state.k + 1 };
}

/** Hint index at which each guess was made, reconstructed from the state machine. */
function guessSteps(state: AttemptState) {
  // Each wrong guess advanced k by one; the final guess happened at the current k.
  const n = state.g.length;
  return state.g.map((_, i) => state.k - (n - 1 - i));
}

export function view(state: AttemptState): DailyView {
  const p = dailyPuzzle(state.r, state.d);
  const guesses = state.g.map((id) => feedback(state.r, p.answerId, id));
  const base: DailyView = {
    region: state.r,
    date: state.d,
    puzzleNo: p.puzzleNo,
    area: state.f ? null : areaAt(getComplexes(state.r), p.complex, state.k),
    totalSteps: p.ladder.length,
    maxAttempts: DAILY.maxAttempts,
    hints: p.ladder.slice(0, state.k),
    guesses: state.f ? guesses : guesses.map((g) => ({ ...g, distanceKm: undefined })),
    multiplier: hintMultiplier(state.k, p.ladder.length),
    finished: state.f,
  };
  if (!state.f) return base;

  const final = guesses[guesses.length - 1];
  const wrong = guesses.filter((g) => !g.correct).length - (final && !final.correct ? 1 : 0);
  const score = final
    ? dailyScore({ k: state.k, steps: p.ladder.length, distanceKm: final.distanceKm, exact: final.correct, sharesLine: final.match.line, wrong })
    : 0;
  const solved = !!final?.correct;
  const steps = guessSteps(state);
  const squares = Array.from({ length: p.ladder.length }, (_, i) => {
    const step = i + 1;
    const gi = steps.indexOf(step);
    if (gi >= 0) return guesses[gi].correct ? "🟩" : "🟥";
    return step <= state.k ? "🟨" : "⬜";
  }).join("");
  const game = getRegion(state.r)!.gameName;
  const misses = guesses.filter((g) => !g.correct).length;
  const ladder = withOriginals(p.ladder, state.r, p.answerId);
  const shareText = `${game} #${p.puzzleNo} · ${score.toLocaleString("en-US")}\n${squares}  (${solved ? `hint ${state.k}` : "missed"}${misses ? `, ${misses} miss${misses > 1 ? "es" : ""}` : ""})`;
  return {
    ...base,
    hints: ladder,
    result: {
      score,
      solved,
      hintsUsed: state.k,
      wrongGuesses: misses,
      answer: p.complex,
      neighborhood: p.features.neighborhood,
      ladder,
      shareText,
    },
  };
}
