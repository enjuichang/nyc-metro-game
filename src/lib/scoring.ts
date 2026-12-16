/** Scoring rules from docs 02 §4 and 03 §4. Pure functions, versioned by SCORING_VERSION. */
export const SCORING_VERSION = "daily-v1";

export const DAILY = {
  maxScore: 5000,
  hintMultipliers: [1.0, 0.9, 0.78, 0.66, 0.54, 0.42, 0.3, 0.2],
  maxAttempts: 3,
  accuracyScale: 0.85,
  accuracyKm: 1.5,
  lineBonus: 0.05,
  lineBonusCap: 0.9,
  wrongPenalty: 0.1,
};

export function hintMultiplier(k: number, steps = DAILY.hintMultipliers.length) {
  const table = DAILY.hintMultipliers;
  if (steps === table.length) return table[Math.min(Math.max(k, 1), table.length) - 1];
  // Shorter ladders (practice filters) rescale the table across the remaining steps (doc 05 §6).
  const pos = steps <= 1 ? 0 : ((k - 1) / (steps - 1)) * (table.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.min(lo + 1, table.length - 1);
  return table[lo] + (table[hi] - table[lo]) * (pos - lo);
}

export function accuracy(distanceKm: number, exact: boolean, sharesLine = false) {
  if (exact) return 1;
  let a = DAILY.accuracyScale * Math.exp(-distanceKm / DAILY.accuracyKm);
  if (sharesLine) a = Math.min(a + DAILY.lineBonus, DAILY.lineBonusCap);
  return a;
}

export function dailyScore(opts: { k: number; steps?: number; distanceKm: number; exact: boolean; sharesLine?: boolean; wrong: number }) {
  const h = hintMultiplier(opts.k, opts.steps);
  const a = accuracy(opts.distanceKm, opts.exact, opts.sharesLine);
  const p = Math.max(0, 1 - DAILY.wrongPenalty * opts.wrong);
  return Math.round(DAILY.maxScore * h * a * p);
}

// ---- Duel (doc 03 §4) ----
export const DUEL = {
  startPoints: 5000,
  solveCost: [0, 100, 200, 300, 450, 600, 800, 1000],
  lateRoundMultiplier: 1.5,
  lateRoundsFrom: 4,
};

/** Duel accuracy has no line bonus. */
const duelAcc = (d: number) => DAILY.accuracyScale * Math.exp(-d / DAILY.accuracyKm);

export function duelWrongPenalty(distanceKm: number) {
  return 100 + Math.round(300 * (1 - duelAcc(distanceKm)));
}

export function duelUnsolvedDeduction(finalDistanceKm: number | null) {
  const a = finalDistanceKm == null ? 0 : duelAcc(finalDistanceKm);
  return 1000 + Math.round(500 * (1 - a));
}

export function duelSolveCost(stage: number) {
  return DUEL.solveCost[Math.min(Math.max(stage, 1), DUEL.solveCost.length) - 1];
}

export function duelRoundMultiplier(round: number) {
  return round >= DUEL.lateRoundsFrom ? DUEL.lateRoundMultiplier : 1;
}
