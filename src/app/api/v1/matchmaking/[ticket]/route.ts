import { cookies } from "next/headers";
import { DuelError } from "@/lib/duel/engine";
import { duelCookie, quickCancel, quickPoll, ticketCookie } from "@/lib/duel/service";
import { serverError } from "@/lib/http";

const opts = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 6 };

export async function GET(_req: Request, ctx: RouteContext<"/api/v1/matchmaking/[ticket]">) {
  const { ticket } = await ctx.params;
  const jar = await cookies();
  const token = jar.get(ticketCookie)?.value;
  try {
    const { matchId } = await quickPoll(ticket, token);
    if (matchId && token) jar.set(duelCookie(matchId), token, opts);
    return Response.json({ ticket, matchId });
  } catch (e) {
    if (e instanceof DuelError) return Response.json({ error: e.code }, { status: 404 });
    return serverError(e);
  }
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/v1/matchmaking/[ticket]">) {
  const { ticket } = await ctx.params;
  await quickCancel(ticket, (await cookies()).get(ticketCookie)?.value);
  return new Response(null, { status: 204 });
}

/** navigator.sendBeacon can only POST: leaving the lobby page cancels the ticket this way. */
export const POST = DELETE;
