import { NextResponse } from "next/server";
import { safeRedirect } from "@/lib/redirect";
import { userClient } from "@/lib/supabase/server";

/** OAuth (Google) and email-confirmation links land here with a one-time code (PKCE). */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeRedirect(url.searchParams.get("next"), url.origin);
  const sb = await userClient();
  if (code && sb) {
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(next);
  }
  return NextResponse.redirect(new URL("/login?error=callback", url.origin));
}
