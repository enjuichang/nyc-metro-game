import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabaseEnabled } from "./config";
import { secretKeyProblem } from "./secretKey";

let warned = false;

/** Supabase client acting as the signed-in user (RLS applies). Null when Supabase isn't configured. */
export async function userClient() {
  if (!supabaseEnabled()) return null;
  // Supabase compares the session's expiry with the clock, so this can only run for a real request.
  await connection();
  const jar = await cookies();
  return createServerClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          // called from a Server Component: the proxy refreshes the session instead
        }
      },
    },
  });
}

/** Service-role client for server-only writes (attempts, scores). Bypasses RLS: never expose. */
export function adminClient() {
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SUPABASE_URL || !key) return null;
  const problem = secretKeyProblem(key, SUPABASE_ANON_KEY);
  if (problem) {
    if (!warned) console.error(`SUPABASE_SECRET_KEY is wrong: ${problem}. Nothing will be saved until it holds the secret key (sb_secret_...) from Supabase > Project Settings > API Keys.`);
    warned = true;
    return null;
  }
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false } });
}
