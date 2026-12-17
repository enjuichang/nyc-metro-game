/**
 * Duel state machine (doc 03 §3). Pure and server-only in use: every function takes `now` and returns a new
 * state, so the server is the only clock. Timers are "lazy": any request calls `advance(state, now)`,
 * which fires every deadline that has passed. No background worker is needed.
 */
import { DUEL, duelRoundMultiplier, duelSolveCost, duelUnsolvedDeduction, duelWrongPenalty } from "../scoring";

export type DuelSettings = { rounds: number; stageSec: number; lockSec: number; revealSec: number; finalSec: number };
export const DEFAULT_SETTINGS: DuelSettings = { rounds: 5, stageSec: 30, lockSec: 15, revealSec: 8, finalSec: 15 };

export type Seat = 0 | 1;
export type DuelPlayer = { seat: Seat; name: string; tokenHash: string; points: number };

export type StageOutcome = { seat: Seat; complexId: string; correct: boolean; distanceKm: number; penalty: number };

export type RoundState = {
  no: number; // 1-based
  answerId: string;
  steps: number; // ladder length
  stage: number; // 1..steps, or steps+1 for the final guess
  stageEndsAt: number;
  lockWindowEndsAt: number | null;
  locks: Partial<Record<Seat, string>>;
  solvedAt: Partial<Record<Seat, number>>; // stage solved
  lastDistanceKm: Partial<Record<Seat, number>>;
  penalties: Record<Seat, number>;
  outcomes: StageOutcome[][]; // per evaluated stage
};

export type RoundResult = {
  no: number;
  answerId: string;
  multiplier: number;
  perSeat: { seat: Seat; solvedAt: number | null; wrongPenalty: number; solveOrMissCost: number; deduction: number; guesses: string[] }[];
};

export type DuelState = {
  id: string;
  code: string;
  status: "waiting" | "playing" | "reveal" | "finished";
  settings: DuelSettings;
  createdAt: number;
  players: DuelPlayer[];
  stations: string[]; // answer complex ids, one per round
  round: RoundState | null;
  revealEndsAt: number | null;
  results: RoundResult[];
  winner: Seat | null; // null with status finished = tie
  version: number;
};

/** Distance from a guess to the answer, supplied by the caller so the engine stays data-free. */
export type Judge = (guessId: string, answerId: string) => number;
/** Ladder length for a station. */
export type Steps = (answerId: string) => number;

export class DuelError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

const SEATS: Seat[] = [0, 1];

export function createDuel(opts: { id: string; code: string; stations: string[]; host: { name: string; tokenHash: string }; now: number; settings?: Partial<DuelSettings> }): DuelState {
  return {
    id: opts.id,
    code: opts.code,
    status: "waiting",
    settings: { ...DEFAULT_SETTINGS, ...opts.settings },
    createdAt: opts.now,
    players: [{ seat: 0, name: opts.host.name, tokenHash: opts.host.tokenHash, points: DUEL.startPoints }],
    stations: opts.stations,
    round: null,
    revealEndsAt: null,
    results: [],
    winner: null,
    version: 0,
  };
}

export function joinDuel(s: DuelState, p: { name: string; tokenHash: string }, now: number, steps: Steps): DuelState {
  if (s.status !== "waiting" || s.players.length >= 2) throw new DuelError("match_full");
  const next = { ...s, players: [...s.players, { seat: 1 as Seat, name: p.name, tokenHash: p.tokenHash, points: DUEL.startPoints }] };
  return startRound(next, 1, now, steps);
}

function startRound(s: DuelState, no: number, now: number, steps: Steps): DuelState {
  const answerId = s.stations[no - 1];
  return {
    ...s,
    status: "playing",
    revealEndsAt: null,
    round: {
      no,
      answerId,
      steps: steps(answerId),
      stage: 1,
      stageEndsAt: now + s.settings.stageSec * 1000,
      lockWindowEndsAt: null,
      locks: {},
      solvedAt: {},
      lastDistanceKm: {},
      penalties: { 0: 0, 1: 0 },
      outcomes: [],
    },
  };
}

const unsolved = (r: RoundState) => SEATS.filter((x) => r.solvedAt[x] == null);

export function lockIn(s: DuelState, seat: Seat, complexId: string, now: number, judge: Judge, steps: Steps): DuelState {
  s = advance(s, now, judge, steps);
  const r = s.round;
  if (s.status !== "playing" || !r) throw new DuelError("not_playing");
  if (r.solvedAt[seat] != null) throw new DuelError("already_solved");
  if (r.locks[seat]) throw new DuelError("already_locked");
  if (r.outcomes.flat().some((o) => o.seat === seat && o.complexId === complexId)) throw new DuelError("already_guessed");
  const locks = { ...r.locks, [seat]: complexId };
  const isFinal = r.stage > r.steps;
  // First lock-in opens the window for the other player: min(lockSec, time left in the stage).
  const lockWindowEndsAt = r.lockWindowEndsAt ?? (isFinal ? r.stageEndsAt : Math.min(now + s.settings.lockSec * 1000, r.stageEndsAt));
  let next: DuelState = { ...s, round: { ...r, locks, lockWindowEndsAt }, version: s.version };
  if (unsolved(r).every((x) => locks[x])) next = evaluate(next, now, judge);
  return next;
}

/** Fire every deadline that has passed. Call before reading or writing a match. */
export function advance(s: DuelState, now: number, judge: Judge, steps: Steps): DuelState {
  for (let guard = 0; guard < 100; guard++) {
    if (s.status === "reveal" && s.revealEndsAt != null && now >= s.revealEndsAt) {
      const nextNo = (s.round?.no ?? 0) + 1;
      s = startRound(s, nextNo, s.revealEndsAt, steps);
      continue;
    }
    if (s.status !== "playing" || !s.round) return s;
    const r = s.round;
    if (r.lockWindowEndsAt != null && now >= r.lockWindowEndsAt) {
      s = evaluate(s, r.lockWindowEndsAt, judge);
      continue;
    }
    if (r.lockWindowEndsAt == null && now >= r.stageEndsAt) {
      // Nobody locked in: next stage, no penalty. After the final guess window, the round ends.
      s = r.stage > r.steps ? endRound(s, r.stageEndsAt) : nextStage(s, r.stageEndsAt);
      continue;
    }
    return s;
  }
  return s;
}

function nextStage(s: DuelState, at: number): DuelState {
  const r = s.round!;
  const stage = r.stage + 1;
  const isFinal = stage > r.steps;
  const dur = (isFinal ? s.settings.finalSec : s.settings.stageSec) * 1000;
  return { ...s, round: { ...r, stage, stageEndsAt: at + dur, lockWindowEndsAt: null, locks: {} } };
}

function evaluate(s: DuelState, at: number, judge: Judge): DuelState {
  const r = s.round!;
  const solvedAt = { ...r.solvedAt };
  const lastDistanceKm = { ...r.lastDistanceKm };
  const penalties = { ...r.penalties };
  const outcomes: StageOutcome[] = [];
  for (const seat of SEATS) {
    const guess = r.locks[seat];
    if (!guess) continue;
    const d = judge(guess, r.answerId);
    const correct = guess === r.answerId;
    let penalty = 0;
    if (correct) solvedAt[seat] = Math.min(r.stage, r.steps);
    else {
      penalty = duelWrongPenalty(d);
      penalties[seat] += penalty;
      lastDistanceKm[seat] = d;
    }
    outcomes.push({ seat, complexId: guess, correct, distanceKm: d, penalty });
  }
  const round: RoundState = { ...r, solvedAt, lastDistanceKm, penalties, locks: {}, lockWindowEndsAt: null, outcomes: [...r.outcomes, outcomes] };
  const next = { ...s, round };
  if (SEATS.every((x) => solvedAt[x] != null) || r.stage > r.steps) return endRound(next, at);
  // Any wrong guess, or no lock at all, shows everyone the next hint.
  return nextStage(next, at);
}

function endRound(s: DuelState, at: number): DuelState {
  const r = s.round!;
  const mult = duelRoundMultiplier(r.no);
  const perSeat = SEATS.map((seat) => {
    const solved = r.solvedAt[seat];
    const solveOrMissCost = solved != null ? duelSolveCost(solved) : duelUnsolvedDeduction(r.lastDistanceKm[seat] ?? null);
    const wrongPenalty = r.penalties[seat];
    const deduction = Math.round((solveOrMissCost + wrongPenalty) * mult);
    const guesses = r.outcomes.flat().filter((o) => o.seat === seat).map((o) => o.complexId);
    return { seat, solvedAt: solved ?? null, wrongPenalty, solveOrMissCost, deduction, guesses };
  });
  const players = s.players.map((p) => ({ ...p, points: Math.max(0, p.points - perSeat[p.seat].deduction) }));
  const results = [...s.results, { no: r.no, answerId: r.answerId, multiplier: mult, perSeat }];
  const knockout = players.some((p) => p.points <= 0);
  if (knockout || r.no >= s.settings.rounds) {
    return { ...s, players, results, status: "finished", revealEndsAt: null, winner: pickWinner(players, results) };
  }
  return { ...s, players, results, status: "reveal", revealEndsAt: at + s.settings.revealSec * 1000 };
}

/** Higher points wins; tie → fewer total stages-to-solve, then less wrong-guess penalty (doc 03 §4.5). */
function pickWinner(players: DuelPlayer[], results: RoundResult[]): Seat | null {
  const [a, b] = players;
  if (a.points !== b.points) return a.points > b.points ? 0 : 1;
  const stages = (seat: Seat) => results.reduce((n, r) => n + (r.perSeat[seat].solvedAt ?? 9), 0);
  if (stages(0) !== stages(1)) return stages(0) < stages(1) ? 0 : 1;
  const pen = (seat: Seat) => results.reduce((n, r) => n + r.perSeat[seat].wrongPenalty, 0);
  if (pen(0) !== pen(1)) return pen(0) < pen(1) ? 0 : 1;
  return null; // TODO: sudden-death round
}
