import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { dailyAnswerId, regionToday } from "../daily";
import { areaAt } from "../cut";
import { buildLadder } from "../ladder";
import { withOriginals } from "../photos";
import { distanceKm } from "../geo";
import { complexById, getComplexes } from "../region";
import { getFeatures, matchGuess } from "../region.server";
import { duelRoundMultiplier } from "../scoring";
import { advance, createDuel, DuelError, joinDuel, lockIn, touch, type DuelState, type Seat } from "./engine";
import { duelQueue } from "./queue";
import { computeRatings, saveRatings } from "./ratings";
import { duelStore } from "./store";
import type { ComplexSummary, HintPayload } from "../types";

const REGION = "nyc";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export const duelCookie = (id: string) => `ns_duel_${id}`;

const ladderCache = new Map<string, HintPayload[]>();
function ladder(answerId: string) {
  let l = ladderCache.get(answerId);
  if (!l) {
    const complexes = getComplexes(REGION);
    const complex = complexById(REGION, answerId)!;
    l = buildLadder({ region: REGION, complex, features: getFeatures(REGION, answerId)!, totalComplexes: complexes.length });
    ladderCache.set(answerId, l);
  }
  return l;
}
const steps = (id: string) => ladder(id).length;
const judge = (g: string, a: string) => {
  const x = complexById(REGION, g), y = complexById(REGION, a);
  if (!x || !y) throw new DuelError("unknown_station");
  return Math.round(distanceKm(x.lat, x.lon, y.lat, y.lon) * 100) / 100;
};

/**
 * 5 random stations, at most 2 per borough where possible, never today's daily answer (doc 03 §2),
 * so a duel can't spoil the daily. TODO: difficulty mix (2 easy, 2 medium, 1 hard).
 */
function pickStations(n: number) {
  const today = dailyAnswerId(REGION, regionToday(REGION));
  const all = getComplexes(REGION).filter((c) => c.id !== today);
  const out: ComplexSummary[] = [];
  while (out.length < n && all.length) {
    const i = randomBytes(4).readUInt32BE(0) % all.length;
    const c = all.splice(i, 1)[0];
    const sameBoro = out.filter((o) => o.borough === c.borough).length;
    if (sameBoro >= 2 && all.length > n) continue;
    out.push(c);
  }
  return out.map((c) => c.id);
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from(randomBytes(6), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
const cleanName = (n: string) => n.replace(/[^\p{L}\p{N} ._-]/gu, "").trim().slice(0, 20) || "Player";

/** Load, run `fn`, save with compare-and-set; retry if another request saved first. */
async function mutate(id: string, fn: (s: DuelState, now: number) => DuelState): Promise<DuelState> {
  const store = duelStore();
  for (let attempt = 0; attempt < 5; attempt++) {
    const cur = await store.get(id);
    if (!cur) throw new DuelError("not_found");
    const now = Date.now();
    const next = fn(cur, now);
    if (next === cur) return cur;
    if (await store.save(next, cur.version)) return { ...next, version: cur.version + 1 };
  }
  throw new DuelError("busy");
}

export async function create(name: string, userId: string | null = null) {
  const token = randomBytes(32).toString("base64url");
  const settings = settingsFromEnv();
  const s = createDuel({ id: randomUUID(), code: newCode(), stations: pickStations(5), host: { name: cleanName(name), tokenHash: hashToken(token), userId }, now: Date.now(), settings });
  await duelStore().insert(s);
  return { state: s, token };
}

export async function join(code: string, name: string, userId: string | null = null) {
  const found = await duelStore().byCode(code.toUpperCase().trim());
  if (!found) throw new DuelError("not_found");
  const token = randomBytes(32).toString("base64url");
  const state = await mutate(found.id, (s, now) => joinDuel(s, { name: cleanName(name), tokenHash: hashToken(token), userId }, now, steps));
  return { state, token };
}

// ---------- quick match (FIFO; rating-based pairing comes with ranked play) ----------
export const ticketCookie = "ns_quick";

function settingsFromEnv() {
  // DUEL_STAGE_SEC shortens stages for local testing only.
  const fast = Number(process.env.DUEL_STAGE_SEC) || undefined;
  return fast ? { stageSec: fast, finalSec: fast, lockSec: Math.min(15, fast) } : undefined;
}

async function tryPair(ticket: string, me: { name: string; tokenHash: string; userId: string | null }) {
  const matchId = randomUUID();
  const other = await duelQueue().claim(ticket, matchId);
  if (!other) return null;
  // The opponent the queue handed us takes seat 0.
  const now = Date.now();
  let s = createDuel({ id: matchId, code: newCode(), stations: pickStations(5), host: { name: other.name, tokenHash: other.tokenHash, userId: other.userId }, now, settings: settingsFromEnv(), mode: "quick" });
  s = joinDuel(s, me, now, steps);
  await duelStore().insert(s);
  return matchId;
}

export async function quickJoin(name: string, userId: string | null = null) {
  const token = randomBytes(32).toString("base64url");
  const me = { name: cleanName(name), tokenHash: hashToken(token), userId };
  const ticket = randomUUID();
  const now = Date.now();
  await duelQueue().enqueue({ ticket, ...me, createdAt: now, lastSeen: now, matchId: null });
  const matchId = await tryPair(ticket, me);
  return { ticket, token, matchId };
}

/** Poll a ticket: keeps it alive and pairs it if someone is waiting. Needs the ticket's token. */
export async function quickPoll(ticket: string, token: string | undefined) {
  if (!UUID.test(ticket)) throw new DuelError("not_found");
  const q = duelQueue();
  const t = await q.get(ticket);
  if (!t || !token || t.tokenHash !== hashToken(token)) throw new DuelError("not_found");
  if (t.matchId) return { matchId: t.matchId };
  await q.touch(ticket);
  return { matchId: await tryPair(ticket, { name: t.name, tokenHash: t.tokenHash, userId: t.userId }) };
}

export async function quickCancel(ticket: string, token: string | undefined) {
  if (!UUID.test(ticket)) return;
  const q = duelQueue();
  const t = await q.get(ticket);
  if (t && token && t.tokenHash === hashToken(token)) await q.cancel(ticket);
}

export function seatOf(s: DuelState, token: string | undefined): Seat | null {
  if (!token) return null;
  const h = hashToken(token);
  return s.players.find((p) => p.tokenHash === h)?.seat ?? null;
}

/** Every poll marks the caller as connected (doc 03 §4.5), then fires any deadline that has passed. */
export async function load(id: string, token: string | undefined) {
  if (!UUID.test(id)) throw new DuelError("not_found");
  const s = await mutate(id, (s, now) => {
    const seat = seatOf(s, token);
    return advance(seat == null ? s : touch(s, seat, now), now, judge, steps);
  });
  return settleRatings(s);
}

/**
 * Apply Glicko-2 once per rated match. The compare-and-set on the match row decides which request
 * records the result, and only that request writes the ratings.
 */
async function settleRatings(s: DuelState): Promise<DuelState> {
  if (s.status !== "finished" || s.ratings) return s;
  const r = await computeRatings(s, REGION);
  if (!r) return s;
  let mine = false;
  const next = await mutate(s.id, (cur) => {
    mine = false;
    if (cur.ratings) return cur;
    mine = true;
    return { ...cur, ratings: r.deltas };
  });
  if (mine) await saveRatings(r.rows);
  return next;
}

export async function lock(id: string, token: string | undefined, complexId: string) {
  if (!UUID.test(id)) throw new DuelError("not_found");
  return mutate(id, (s, now) => {
    const seat = seatOf(s, token);
    if (seat == null) throw new DuelError("not_a_player");
    return lockIn(touch(s, seat, now), seat, complexId, now, judge, steps);
  }).then(settleRatings);
}

// ---------- what each player may see ----------
export type DuelView = ReturnType<typeof view>;

export function view(s: DuelState, seat: Seat | null) {
  const r = s.round;
  const opp = seat == null ? null : ((1 - seat) as Seat);
  const name = (id: string) => complexById(REGION, id)?.name ?? id;
  const roundOpen = s.status === "playing" && r;
  const last = s.results[s.results.length - 1];
  return {
    id: s.id,
    code: s.code,
    status: s.status,
    serverNow: Date.now(),
    mySeat: seat,
    rounds: s.settings.rounds,
    players: s.players.map((p) => ({ seat: p.seat, name: p.name, points: p.points })),
    winner: s.winner,
    endedBy: s.endedBy,
    mode: s.mode,
    ratings: s.ratings ?? null,
    // When the opponent stops polling, show how long until they forfeit the round.
    opponentAwayUntil:
      s.status === "playing" && opp != null && Date.now() - s.lastSeen[opp] > 5000 && !(r?.forfeited[opp]) && r?.solvedAt[opp] == null
        ? s.lastSeen[opp] + s.settings.graceSec * 1000
        : null,
    revealEndsAt: s.revealEndsAt,
    round: roundOpen
      ? {
          no: r.no,
          stage: r.stage,
          steps: r.steps,
          isFinal: r.stage > r.steps,
          multiplier: duelRoundMultiplier(r.no),
          stageEndsAt: r.stageEndsAt,
          lockWindowEndsAt: r.lockWindowEndsAt,
          hints: ladder(r.answerId).slice(0, Math.min(r.stage, r.steps)),
          area: areaAt(getComplexes(REGION), complexById(REGION, r.answerId)!, Math.min(r.stage, r.steps)),
          iLocked: seat != null && !!r.locks[seat],
          opponentLocked: opp != null && !!r.locks[opp],
          iSolved: seat != null && r.solvedAt[seat] != null,
          opponentSolved: opp != null && r.solvedAt[opp] != null,
          iForfeited: seat != null && !!r.forfeited[seat],
          opponentForfeited: opp != null && !!r.forfeited[opp],
          // My own guesses with feedback, but no distance, nor the penalty, which is worked out from it. Only right/wrong for the opponent, never the station.
          myGuesses: r.outcomes.flat().filter((o) => o.seat === seat).map((o) => ({ complexId: o.complexId, name: name(o.complexId), correct: o.correct, match: matchGuess(REGION, o.complexId, r.answerId) })),
          opponentWrong: r.outcomes.flat().filter((o) => o.seat === opp && !o.correct).length,
        }
      : null,
    // After a round ends, both guesses and the answer are revealed.
    lastRound: last && s.status !== "playing"
      ? {
          no: last.no,
          answer: complexById(REGION, last.answerId),
          multiplier: last.multiplier,
          ladder: withOriginals(ladder(last.answerId), REGION, last.answerId),
          perSeat: last.perSeat.map((p) => ({ ...p, guesses: p.guesses.map((g) => complexById(REGION, g)).filter(Boolean) as ComplexSummary[] })),
        }
      : null,
    history: s.results.map((x) => ({ no: x.no, answer: name(x.answerId), deductions: x.perSeat.map((p) => p.deduction) })),
  };
}
