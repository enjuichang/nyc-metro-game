import "server-only";
import { cookies } from "next/headers";
import { cookieAttempt, type AttemptState } from "./attempt";
import { playedLate, puzzleNumber, regionToday } from "./daily";
import { view } from "./engine";
import { currentUserId, loadDailyStates } from "./supabase/session";

/** How many past days stay open to play. Today's puzzle comes on top of these. */
export const ARCHIVE_DAYS = 7;
/** How many of a signed-in player's rounds the archive goes back through. */
const HISTORY_LIMIT = 100;

const addDays = (date: string, n: number) => new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);

/** Can this day's puzzle be started now? Never true for a future day. */
export function isOpen(region: string, date: string, today = regionToday(region)) {
  return date <= today && date >= addDays(today, -ARCHIVE_DAYS) && puzzleNumber(region, date) >= 1;
}

export type ArchiveDay = {
  date: string;
  puzzleNo: number;
  today: boolean;
  /** Oldest open day: it closes at the region's next midnight. */
  lastDay: boolean;
  status: "new" | "started" | "finished";
  late: boolean;
  /** Only once finished, so the list never gives a station away. */
  result: { score: number; solved: boolean; hintsUsed: number; station: string } | null;
};

/** Every day that's still open, newest first, then older days this player finished. */
export async function archiveDays(region: string): Promise<ArchiveDay[]> {
  const today = regionToday(region);
  const open = Array.from({ length: ARCHIVE_DAYS + 1 }, (_, i) => addDays(today, -i)).filter((d) => isOpen(region, d, today));
  const jar = await cookies();
  const userId = await currentUserId();
  const mine = new Map<string, AttemptState>();
  for (const d of open) {
    const s = cookieAttempt(jar, region, d);
    if (s) mine.set(d, s);
  }
  // The server's copy wins over this browser's, as it does when playing.
  if (userId) for (const s of await loadDailyStates(userId, region, HISTORY_LIMIT)) mine.set(s.d, s);

  const older = [...mine.values()].filter((s) => s.f && s.d < open[open.length - 1]).map((s) => s.d).sort().reverse();
  return [...open, ...older].map((date) => {
    const s = mine.get(date);
    const r = s?.f ? view(s).result : undefined;
    return {
      date,
      puzzleNo: puzzleNumber(region, date),
      today: date === today,
      lastDay: date === addDays(today, -ARCHIVE_DAYS),
      status: !s ? "new" : s.f ? "finished" : "started",
      late: !!s && playedLate(s),
      result: r ? { score: r.score, solved: r.solved, hintsUsed: r.hintsUsed, station: r.answer.name } : null,
    };
  });
}
