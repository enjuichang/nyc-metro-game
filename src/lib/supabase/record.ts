import "server-only";
import type { AttemptState } from "../attempt";
import { SCORING_VERSION } from "../scoring";
import type { DailyView } from "../types";
import { adminClient, userClient } from "./server";

/** Persist a finished daily attempt for signed-in players. Guests stay cookie-only for now. */
export async function recordFinishedAttempt(state: AttemptState, v: DailyView) {
  const admin = adminClient();
  const sb = await userClient();
  if (!admin || !sb || !v.result) return;
  const { data } = await sb.auth.getUser();
  if (!data.user) return;
  const final = v.guesses[v.guesses.length - 1];
  const { error } = await admin.from("daily_attempt").insert({
    region_id: state.r,
    puzzle_date: state.d,
    user_id: data.user.id,
    started_at: new Date(state.s).toISOString(),
    finished_at: new Date(state.e ?? Date.now()).toISOString(),
    hints_revealed: v.result.hintsUsed,
    wrong_guesses: v.result.wrongGuesses,
    solved: v.result.solved,
    final_guess_complex_id: final?.complexId ?? null,
    distance_m: final ? Math.round(final.distanceKm * 1000) : null,
    score: v.result.score,
    scoring_version: SCORING_VERSION,
  });
  // Unique (puzzle, user): a second finished attempt (e.g. another device) is ignored on purpose.
  if (error && error.code !== "23505") console.error("record attempt failed", error);
}
