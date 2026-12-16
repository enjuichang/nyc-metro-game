import { Suspense } from "react";
import { LoginForm } from "@/components/LoginForm";
import { supabaseEnabled } from "@/lib/supabase/config";

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-3xl font-bold">Sign in</h1>
      <p className="mt-2 text-muted">Keep your streak across devices and get on the leaderboard. You can play the daily without an account.</p>
      {supabaseEnabled() ? (
        <Suspense>
          <LoginForm />
        </Suspense>
      ) : (
        <p className="mt-6 rounded-[12px] border border-line bg-card p-4 text-sm">Accounts aren&apos;t switched on yet. Add the Supabase keys to <code>.env.local</code> (see the README) to enable Google and email sign-in.</p>
      )}
    </div>
  );
}
