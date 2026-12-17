import { cookies } from "next/headers";
import { DuelError } from "@/lib/duel/engine";
import { duelCookie, load, seatOf, view } from "@/lib/duel/service";

export async function GET(_req: Request, ctx: RouteContext<"/api/v1/duels/[id]">) {
  const { id } = await ctx.params;
  try {
    const s = await load(id);
    const seat = seatOf(s, (await cookies()).get(duelCookie(id))?.value);
    return Response.json(view(s, seat));
  } catch (e) {
    if (e instanceof DuelError) return Response.json({ error: e.code }, { status: e.code === "not_found" ? 404 : 409 });
    throw e;
  }
}
