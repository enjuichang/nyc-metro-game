import { cookies } from "next/headers";
import { z } from "zod";
import { cookieName, sign, verify } from "@/lib/attempt";
import { regionToday } from "@/lib/daily";
import { GameError, guess, newAttempt, reveal, view } from "@/lib/engine";
import { getRegion } from "@/lib/region";
import { recordFinishedAttempt } from "@/lib/supabase/record";

const Body = z.object({ complexId: z.string().max(40).optional() }).optional();

export async function POST(req: Request, ctx: RouteContext<"/api/v1/daily/[region]/[action]">) {
  const { region, action } = await ctx.params;
  if (!getRegion(region)) return Response.json({ error: "unknown_region" }, { status: 404 });
  const jar = await cookies();
  const today = regionToday(region);
  let state = verify(jar.get(cookieName(region))?.value);
  // Attempts count for the day they were started and stay valid for 24 h (doc 02 §9).
  if (!state || state.r !== region || (state.d !== today && Date.now() - state.s > 86400000) || (state.d !== today && state.f)) {
    state = null;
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
    jar.set(cookieName(region), sign(state), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 48 });
    const v = view(state);
    if (state.f && !wasFinished) await recordFinishedAttempt(state, v);
    return Response.json(v);
  } catch (e) {
    if (e instanceof GameError) return Response.json({ error: e.code }, { status: e.status });
    if (e instanceof z.ZodError) return Response.json({ error: "bad_request" }, { status: 400 });
    throw e;
  }
}
