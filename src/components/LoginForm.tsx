"use client";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/config";

const SOCIAL = [
  {
    id: "google",
    label: "Google",
    icon: <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>,
  },
  {
    id: "facebook",
    label: "Facebook",
    icon: <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden><path fill="#0866FF" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.8v8.4A12 12 0 0 0 24 12z"/></svg>,
  },
] as const;
const OFFLINE = "Couldn't reach the sign-in service. Check your connection and try again.";
type Social = (typeof SOCIAL)[number]["id"];

/** Which social logins are switched on in Supabase, so a button never leads to a "provider is not enabled" error. */
function useEnabledSocial() {
  const [enabled, setEnabled] = useState<Social[]>([]);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY! }, signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`settings ${r.status}`))))
      .then((s: { external?: Record<string, boolean> }) => setEnabled(SOCIAL.map((p) => p.id).filter((id) => s.external?.[id])))
      .catch(() => {}); // email sign-in still works
    return () => ctrl.abort();
  }, []);
  return enabled;
}

export function LoginForm() {
  const sb = browserClient()!;
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(params.get("error") ? "Sign-in didn't complete. Try again." : null);
  const [busy, setBusy] = useState(false);

  const social = useEnabledSocial();

  const signInWith = async (provider: Social) => {
    setMsg(null);
    const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: `${location.origin}/auth/callback?next=/daily/nyc` } });
    if (error) setMsg("Sign-in didn't start. Try again.");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    if (mode === "signin") {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      // One message for every failure, so accounts can't be enumerated (doc 08 §7).
      if (error) setMsg(isAuthRetryableFetchError(error) ? OFFLINE : "Invalid email or password.");
      else { router.push("/daily/nyc"); router.refresh(); }
    } else {
      if (!name.trim()) { setMsg("Choose a display name."); setBusy(false); return; }
      if (password.length < 10) { setMsg("Use at least 10 characters."); setBusy(false); return; }
      const { error } = await sb.auth.signUp({ email, password, options: { data: { full_name: name.trim() }, emailRedirectTo: `${location.origin}/auth/callback?next=/daily/nyc` } });
      setMsg(error ? (isAuthRetryableFetchError(error) ? OFFLINE : error.message) : "Check your email for a link to confirm your account.");
    }
    setBusy(false);
  };

  return (
    <div className="mt-6 space-y-6">
      {social.length > 0 && (
        <>
          <div className="space-y-3">
            {SOCIAL.filter((p) => social.includes(p.id)).map((p) => (
              <button key={p.id} onClick={() => signInWith(p.id)} className="btn btn-plain w-full">
                {p.icon}
                Continue with {p.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3 text-sm text-muted"><span className="h-[3px] flex-1 bg-line" />or<span className="h-[3px] flex-1 bg-line" /></div>
        </>
      )}
      <form onSubmit={submit} className="space-y-3">
        {mode === "signup" && (
          <input required maxLength={40} autoComplete="nickname" aria-label="Display name" placeholder="Display name (shown on the leaderboard)" value={name} onChange={(e) => setName(e.target.value)} className="field" />
        )}
        <input type="email" required autoComplete="email" aria-label="Email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="field" />
        <input type="password" required autoComplete={mode === "signin" ? "current-password" : "new-password"} aria-label="Password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="field" />
        <button disabled={busy} className="btn btn-go w-full">{mode === "signin" ? "Sign in" : "Create account"}</button>
      </form>
      {msg && <p className="font-bold" role="status">{msg}</p>}
      <button className="font-bold text-accent underline underline-offset-4" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setMsg(null); }}>
        {mode === "signin" ? "New here? Create an account" : "Have an account? Sign in"}
      </button>
      <p className="text-sm text-muted">
        By signing in or creating an account you agree to the <Link href="/terms" className="underline">terms</Link> and <Link href="/privacy" className="underline">privacy policy</Link>.
      </p>
    </div>
  );
}
