import { cookies } from "next/headers";
import { DuelError } from "@/lib/duel/engine";
import { duelCookie, load, seatOf, view } from "@/lib/duel/service";
import { serverError } from "@/lib/http";

export async function GET(_req: Request, ctx: RouteContext<"/api/v1/duels/[id]">) {
  const { id } = await ctx.params;
  try {
    const token = (await cookies()).get(duelCookie(id))?.value;
    const s = await load(id, token);
    const seat = seatOf(s, token);
    return Response.json(view(s, seat));
  } catch (e) {
    if (e instanceof DuelError) return Response.json({ error: e.code }, { status: e.code === "not_found" ? 404 : 409 });
    return serverError(e);
  }
}
