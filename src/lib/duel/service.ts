import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { dailyAnswerId, regionToday } from "../daily";
import { buildLadder } from "../ladder";
import { distanceKm } from "../geo";
import { complexById, getComplexes } from "../region";
import { getFeatures } from "../region.server";
import { duelRoundMultiplier } from "../scoring";
import { advance, createDuel, DuelError, joinDuel, lockIn, type DuelState, type Seat } from "./engine";
import { duelStore } from "./store";
import type { ComplexSummary, HintPayload } from "../types";

const REGION = "nyc";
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

export async function create(name: string) {
  const token = randomBytes(32).toString("base64url");
  // DUEL_STAGE_SEC shortens stages for local testing only.
  const fast = Number(process.env.DUEL_STAGE_SEC) || undefined;
  const settings = fast ? { stageSec: fast, finalSec: fast, lockSec: Math.min(15, fast) } : undefined;
  const s = createDuel({ id: randomUUID(), code: newCode(), stations: pickStations(5), host: { name: cleanName(name), tokenHash: hashToken(token) }, now: Date.now(), settings });
  await duelStore().insert(s);
  return { state: s, token };
}

export async function join(code: string, name: string) {
  const found = await duelStore().byCode(code.toUpperCase().trim());
  if (!found) throw new DuelError("not_found");
  const token = randomBytes(32).toString("base64url");
  const state = await mutate(found.id, (s, now) => joinDuel(s, { name: cleanName(name), tokenHash: hashToken(token) }, now, steps));
  return { state, token };
}

export function seatOf(s: DuelState, token: string | undefined): Seat | null {
  if (!token) return null;
  const h = hashToken(token);
  return s.players.find((p) => p.tokenHash === h)?.seat ?? null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function load(id: string) {
  if (!UUID.test(id)) throw new DuelError("not_found");
  return mutate(id, (s, now) => advance(s, now, judge, steps));
}

export async function lock(id: string, token: string | undefined, complexId: string) {
  if (!UUID.test(id)) throw new DuelError("not_found");
  return mutate(id, (s, now) => {
    const seat = seatOf(s, token);
    if (seat == null) throw new DuelError("not_a_player");
    return lockIn(s, seat, complexId, now, judge, steps);
  });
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
          iLocked: seat != null && !!r.locks[seat],
          opponentLocked: opp != null && !!r.locks[opp],
          iSolved: seat != null && r.solvedAt[seat] != null,
          opponentSolved: opp != null && r.solvedAt[opp] != null,
          // My own guesses with feedback; only right/wrong for the opponent, never the station.
          myGuesses: r.outcomes.flat().filter((o) => o.seat === seat).map((o) => ({ complexId: o.complexId, name: name(o.complexId), correct: o.correct, distanceKm: o.distanceKm, penalty: o.penalty })),
          opponentWrong: r.outcomes.flat().filter((o) => o.seat === opp && !o.correct).length,
        }
      : null,
    // After a round ends, both guesses and the answer are revealed.
    lastRound: last && s.status !== "playing"
      ? {
          no: last.no,
          answer: complexById(REGION, last.answerId),
          multiplier: last.multiplier,
          ladder: ladder(last.answerId),
          perSeat: last.perSeat.map((p) => ({ ...p, guesses: p.guesses.map((g) => complexById(REGION, g)).filter(Boolean) as ComplexSummary[] })),
        }
      : null,
    history: s.results.map((x) => ({ no: x.no, answer: name(x.answerId), deductions: x.perSeat.map((p) => p.deduction) })),
  };
}
