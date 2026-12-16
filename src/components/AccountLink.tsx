import Link from "next/link";
import { userClient } from "@/lib/supabase/server";

export async function AccountLink() {
  const sb = await userClient();
  if (!sb) return null;
  const { data } = await sb.auth.getUser();
  if (!data.user) return <Link href="/login" className="text-sm text-white/80 hover:text-white">Sign in</Link>;
  const name = (data.user.user_metadata?.full_name as string | undefined) ?? data.user.email;
  return (
    <form action="/auth/signout" method="post" className="flex items-center gap-3 text-sm text-white/80">
      <span className="hidden sm:inline">{name}</span>
      <button className="hover:text-white">Sign out</button>
    </form>
  );
}
