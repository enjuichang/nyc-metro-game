import { cookies } from "next/headers";
import { z } from "zod";
import { currentUserId } from "@/lib/supabase/session";
import { duelCookie, quickJoin, ticketCookie } from "@/lib/duel/service";
import { serverError } from "@/lib/http";

const Body = z.object({ name: z.string().max(40) });
const opts = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 6 };

/** Join the quick-match queue. Pairs at once if someone is waiting. */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });
  try {
    const { ticket, token, matchId } = await quickJoin(parsed.data.name, await currentUserId());
    const jar = await cookies();
    jar.set(ticketCookie, token, opts);
    if (matchId) jar.set(duelCookie(matchId), token, opts);
    return Response.json({ ticket, matchId });
  } catch (e) {
    return serverError(e);
  }
}
