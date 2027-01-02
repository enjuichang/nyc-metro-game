import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/Page";
import { LoginForm } from "@/components/LoginForm";
import { supabaseEnabled } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Sign in · Next Stop" };

export default function LoginPage() {
  return (
    <Page title="Sign in">
      <p className="text-muted">Keep your streak across devices and get on the leaderboard. You can play the daily without an account.</p>
      {supabaseEnabled() ? (
        <Suspense>
          <LoginForm />
        </Suspense>
      ) : (
        <p className="mt-4 border-2 border-[#e9c98b] bg-white p-3 text-sm">Accounts aren&apos;t switched on yet. Add the Supabase keys to <code>.env.local</code> (see the README) to enable sign-in.</p>
      )}
    </Page>
  );
}
