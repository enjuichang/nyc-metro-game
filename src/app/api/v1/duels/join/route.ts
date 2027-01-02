import { cookies } from "next/headers";
import { z } from "zod";
import { currentUserId } from "@/lib/supabase/session";
import { DuelError } from "@/lib/duel/engine";
import { duelCookie, join, view } from "@/lib/duel/service";
import { serverError } from "@/lib/http";

const Body = z.object({ code: z.string().min(4).max(12), name: z.string().max(40) });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });
  try {
    const { state, token } = await join(parsed.data.code, parsed.data.name, await currentUserId());
    (await cookies()).set(duelCookie(state.id), token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 6 });
    return Response.json(view(state, 1));
  } catch (e) {
    if (e instanceof DuelError) return Response.json({ error: e.code }, { status: e.code === "not_found" ? 404 : 409 });
    return serverError(e);
  }
}
