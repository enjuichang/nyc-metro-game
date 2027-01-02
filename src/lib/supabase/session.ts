import "server-only";
import type { AttemptState } from "../attempt";
import { adminClient, userClient } from "./server";

/**
 * The signed-in user's id, or null for guests and when Supabase isn't fully configured. Without the
 * server key we can't store their state, so they play like guests rather than losing progress.
 */
export async function currentUserId() {
  if (!adminClient()) return null;
  const sb = await userClient();
  if (!sb) return null;
  const { data } = await sb.auth.getUser();
  return data.user?.id ?? null;
}

/** The user's most recent daily states, newest first. */
export async function loadDailyStates(userId: string, region: string, limit = 2): Promise<AttemptState[]> {
  const admin = adminClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("daily_session")
    .select("state")
    .eq("user_id", userId)
    .eq("region_id", region)
    .order("puzzle_date", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((r) => r.state as AttemptState);
}

/** The user's state for one day's puzzle. */
export async function loadDailyState(userId: string, region: string, date: string): Promise<AttemptState | null> {
  const admin = adminClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("daily_session")
    .select("state")
    .eq("user_id", userId)
    .eq("region_id", region)
    .eq("puzzle_date", date)
    .maybeSingle();
  if (error) throw error;
  return (data?.state as AttemptState | undefined) ?? null;
}

export async function saveDailyState(userId: string, state: AttemptState) {
  const admin = adminClient();
  if (!admin) return;
  const { error } = await admin
    .from("daily_session")
    .upsert({ user_id: userId, region_id: state.r, puzzle_date: state.d, state, updated_at: new Date().toISOString() });
  if (error) throw error;
}
