import { cookies } from "next/headers";
import { z } from "zod";
import { cookieName, sign, verify, type AttemptState } from "@/lib/attempt";
import { regionToday } from "@/lib/daily";
import { GameError, guess, newAttempt, reveal, view } from "@/lib/engine";
import { getRegion } from "@/lib/region";
import { recordFinishedAttempt } from "@/lib/supabase/record";
import { currentUserId, loadDailyStates, saveDailyState } from "@/lib/supabase/session";
import { serverError } from "@/lib/http";

const Body = z.object({ complexId: z.string().max(40).optional() }).optional();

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
  const jar = await cookies();
  const today = regionToday(region);
  // Signed-in players' state lives on the server, so clearing cookies can't restart a day.
  // Guests keep theirs in the signed cookie (guests never reach the leaderboard).
  const userId = await currentUserId();
  const cookieState = verify(jar.get(cookieName(region))?.value);
  // Attempts count for the day they were started and stay valid for 24 h (doc 02 §9).
  const usable = (s: AttemptState | null): s is AttemptState =>
    !!s && s.r === region && (s.d === today || (!s.f && Date.now() - s.s <= 86400000));
  let state: AttemptState | null = userId ? ((await loadDailyStates(userId, region)).find(usable) ?? null) : usable(cookieState) ? cookieState : null;
  // A guest who signs in keeps the attempt they already started on this device (doc 08 §6).
  let adoptedFinished = false;
  if (userId && !state && usable(cookieState)) {
    state = cookieState;
    adoptedFinished = cookieState.f;
  }

  try {
    const body = Body.parse(await req.json().catch(() => undefined));
    const wasFinished = state?.f ?? false;
    switch (action) {
      case "start":
        state ??= newAttempt(region, today);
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
    jar.set(cookieName(region), sign(state), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 48 });
    const v = view(state);
    if (userId && state.f && (!wasFinished || adoptedFinished)) await recordFinishedAttempt(userId, state, v);
    return Response.json(v);
  } catch (e) {
    if (e instanceof GameError) return Response.json({ error: e.code }, { status: e.status });
    if (e instanceof z.ZodError) return Response.json({ error: "bad_request" }, { status: 400 });
    throw e;
  }
}
