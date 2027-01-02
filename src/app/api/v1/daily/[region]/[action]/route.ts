import { cookies } from "next/headers";
import { z } from "zod";
import { ARCHIVE_DAYS, isOpen } from "@/lib/archive";
import { cookieAttempt, cookieName, dayCookieName, sign, verify, type AttemptState } from "@/lib/attempt";
import { playedLate, regionToday } from "@/lib/daily";
import { GameError, guess, newAttempt, reveal, view } from "@/lib/engine";
import { getRegion } from "@/lib/region";
import { recordFinishedAttempt } from "@/lib/supabase/record";
import { currentUserId, loadDailyState, loadDailyStates, saveDailyState } from "@/lib/supabase/session";
import { serverError } from "@/lib/http";

const Body = z.object({ complexId: z.string().max(40).optional(), date: z.iso.date().optional() }).optional();

export async function POST(req: Request, ctx: RouteContext<"/api/v1/daily/[region]/[action]">) {
  try {
    return await play(req, ctx);
  } catch (e) {
    return serverError(e);
  }
}

async function play(req: Request, ctx: RouteContext<"/api/v1/daily/[region]/[action]">) {
  const { region, action } = await ctx.params;
  if (!getRegion(region)) return Response.json({ error: "unknown_region" }, { status: 404 });
  const parsed = Body.safeParse(await req.json().catch(() => undefined));
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });
  const body = parsed.data;
  const jar = await cookies();
  const today = regionToday(region);
  // The archive asks for one exact day. Without a date, this is the daily.
  const day = body?.date ?? null;
  if (day && day > today) return Response.json({ error: "puzzle_closed" }, { status: 403 });
  // Signed-in players' state lives on the server, so clearing cookies can't restart a day.
  // Guests keep theirs in the signed cookie (guests never reach the leaderboard).
  const userId = await currentUserId();
  const cookieState = day ? cookieAttempt(jar, region, day) : verify(jar.get(cookieName(region))?.value);
  // Attempts count for the day they were started and stay valid for 24 h (doc 02 §9).
  const usable = (s: AttemptState | null): s is AttemptState =>
    !!s && s.r === region && (day
      ? s.d === day && (s.f || isOpen(region, day, today) || Date.now() - s.s <= 86400000)
      // A late round belongs to the archive, so it must not stand in for today's puzzle.
      : s.d === today || (!s.f && !playedLate(s)));
  const saved = !userId ? [cookieState] : day ? [await loadDailyState(userId, region, day)] : await loadDailyStates(userId, region, ARCHIVE_DAYS + 2);
  let state: AttemptState | null = saved.find(usable) ?? null;
  // A guest who signs in keeps the attempt they already started on this device (doc 08 §6).
  let adoptedFinished = false;
  if (userId && !state && usable(cookieState)) {
    state = cookieState;
    adoptedFinished = cookieState.f;
  }

  try {
    const wasFinished = state?.f ?? false;
    switch (action) {
      case "start":
        if (!state && day && !isOpen(region, day, today)) throw new GameError("puzzle_closed", 403);
        state ??= newAttempt(region, day ?? today);
        break;
      case "reveal":
        if (!state) throw new GameError("no_attempt", 409);
        state = reveal(state);
        break;
      case "guess":
        if (!state) throw new GameError("no_attempt", 409);
        if (!body?.complexId) throw new GameError("missing_complex");
        state = guess(state, body.complexId);
        break;
      default:
        return Response.json({ error: "unknown_action" }, { status: 404 });
    }
    if (userId) await saveDailyState(userId, state);
    const cookie = { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" } as const;
    if (!day || day === today) jar.set(cookieName(region), sign(state), { ...cookie, maxAge: 60 * 60 * 48 });
    if (!userId) jar.set(dayCookieName(region, state.d), sign(state), { ...cookie, maxAge: 60 * 60 * 24 * (ARCHIVE_DAYS + 1) });
    const v = view(state);
    if (userId && state.f && (!wasFinished || adoptedFinished) && !playedLate(state)) await recordFinishedAttempt(userId, state, v);
    return Response.json(v);
  } catch (e) {
    if (e instanceof GameError) return Response.json({ error: e.code }, { status: e.status });
    throw e;
  }
}
