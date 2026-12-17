import "server-only";
import { adminClient } from "../supabase/server";
import type { DuelState, Seat } from "./engine";
import { DEFAULT_RATING, updateRating, type Rating } from "./glicko2";

/** Rated = quick match, both players signed in, and not the same account on two devices. */
export function isRated(s: DuelState) {
  const [a, b] = s.players;
  return s.mode === "quick" && !!a?.userId && !!b?.userId && a.userId !== b.userId;
}

/**
 * Compute both players' new ratings for a finished match. Returns null when ratings are off
 * (no Supabase) or the match isn't rated. Nothing is written here; see saveRatings.
 */
export async function computeRatings(s: DuelState, region: string) {
  const db = adminClient();
  if (!db || !isRated(s) || s.status !== "finished") return null;
  const ids = s.players.map((p) => p.userId!) as [string, string];
  const { data, error } = await db.from("duel_rating").select("user_id, rating, rd, vol, played, wins").eq("region_id", region).in("user_id", ids);
  if (error) throw error;
  const cur = ids.map((id) => data?.find((r) => r.user_id === id) ?? { user_id: id, ...DEFAULT_RATING, played: 0, wins: 0 });
  const score = (seat: Seat) => (s.winner == null ? 0.5 : s.winner === seat ? 1 : 0);
  const asRating = (r: { rating: number; rd: number; vol: number }): Rating => ({ rating: r.rating, rd: r.rd, vol: r.vol });
  const next = ([0, 1] as Seat[]).map((seat) => updateRating(asRating(cur[seat]), [{ opp: asRating(cur[1 - seat]), score: score(seat) }]));
  return {
    deltas: ([0, 1] as Seat[]).map((seat) => ({ seat, before: Math.round(cur[seat].rating), after: Math.round(next[seat].rating) })),
    rows: ([0, 1] as Seat[]).map((seat) => ({
      user_id: ids[seat],
      region_id: region,
      ...next[seat],
      played: cur[seat].played + 1,
      wins: cur[seat].wins + (s.winner === seat ? 1 : 0),
      updated_at: new Date().toISOString(),
    })),
  };
}

export async function saveRatings(rows: NonNullable<Awaited<ReturnType<typeof computeRatings>>>["rows"]) {
  const db = adminClient();
  if (!db) return;
  const { error } = await db.from("duel_rating").upsert(rows);
  if (error) throw error;
}
