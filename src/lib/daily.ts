import "server-only";
import { gameSecret as SECRET } from "./secret";
import { createHmac } from "node:crypto";
import { getComplexes, getRegion } from "./region";
import { getFeatures } from "./region.server";
import { buildLadder } from "./ladder";
import type { AttemptState } from "./attempt";

/** Today's date (YYYY-MM-DD) in the region's time zone (doc 02 §1). */
export function regionToday(region: string, now = new Date()) {
  const tz = getRegion(region)?.timezone ?? "UTC";
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function puzzleNumber(region: string, date: string) {
  const epoch = getRegion(region)!.epoch;
  return Math.round((Date.parse(date) - Date.parse(epoch)) / 86400000) + 1;
}

/** A round counts for its day if it started that day and took at most 24 h (doc 02 §9). Late ones stay off the leaderboard. */
export function playedLate(state: AttemptState, now = Date.now()) {
  return regionToday(state.r, new Date(state.s)) > state.d || (state.e ?? now) - state.s > 86400000;
}

function seededShuffle<T>(items: T[], seed: string) {
  const arr = [...items];
  let counter = 0;
  const rand = () => {
    const h = createHmac("sha256", SECRET()).update(`${seed}:${counter++}`).digest();
    return h.readUInt32BE(0) / 2 ** 32;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const cycleCache = new Map<string, string[]>();

/**
 * Pick the daily station. Stations are dealt from a secret seeded shuffle, one cycle at a time,
 * so no station repeats until every station has been used (doc 02 §6).
 * TODO: borough spread and weekday difficulty curve once difficulty data exists.
 */
export function dailyAnswerId(region: string, date: string) {
  const ids = getComplexes(region).map((c) => c.id).sort();
  const n = puzzleNumber(region, date) - 1;
  const cycle = Math.floor(n / ids.length);
  const key = `${region}:${cycle}`;
  let order = cycleCache.get(key);
  if (!order) {
    order = seededShuffle(ids, key);
    cycleCache.set(key, order);
  }
  return order[((n % ids.length) + ids.length) % ids.length];
}

export function dailyPuzzle(region: string, date: string) {
  const answerId = dailyAnswerId(region, date);
  const complexes = getComplexes(region);
  const complex = complexes.find((c) => c.id === answerId)!;
  const features = getFeatures(region, answerId)!;
  const ladder = buildLadder({ region, complex, features, totalComplexes: complexes.length });
  return { region, date, puzzleNo: puzzleNumber(region, date), answerId, complex, features, ladder };
}
