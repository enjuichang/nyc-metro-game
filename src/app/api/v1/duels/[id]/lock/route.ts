import { cookies } from "next/headers";
import { z } from "zod";
import { DuelError } from "@/lib/duel/engine";
import { duelCookie, lock, seatOf, view } from "@/lib/duel/service";
import { serverError } from "@/lib/http";

const Body = z.object({ complexId: z.string().max(40) });

export async function POST(req: Request, ctx: RouteContext<"/api/v1/duels/[id]/lock">) {
  const { id } = await ctx.params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });
  const token = (await cookies()).get(duelCookie(id))?.value;
  try {
    const s = await lock(id, token, parsed.data.complexId);
    return Response.json(view(s, seatOf(s, token)));
  } catch (e) {
    if (e instanceof DuelError) return Response.json({ error: e.code }, { status: e.code === "not_found" ? 404 : 409 });
    return serverError(e);
  }
}
