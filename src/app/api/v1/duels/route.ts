import { cookies } from "next/headers";
import { z } from "zod";
import { currentUserId } from "@/lib/supabase/session";
import { DuelError } from "@/lib/duel/engine";
import { create, duelCookie, view } from "@/lib/duel/service";
import { serverError } from "@/lib/http";

const Body = z.object({ name: z.string().max(40) });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });
  try {
    const { state, token } = await create(parsed.data.name, await currentUserId());
    (await cookies()).set(duelCookie(state.id), token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 6 });
    return Response.json(view(state, 0));
  } catch (e) {
    if (e instanceof DuelError) return Response.json({ error: e.code }, { status: 400 });
    return serverError(e);
  }
}
