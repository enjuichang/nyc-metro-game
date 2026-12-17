"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

const ERR: Record<string, string> = { not_found: "No match with that code.", match_full: "That match already has two players.", bad_request: "Check the code and your name." };

export function DuelLobby() {
  const router = useRouter();
  const [name, setName] = useState("");
  const params = useSearchParams();
  const [code, setCode] = useState((params.get("code") ?? "").toUpperCase().slice(0, 6));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticket, setTicket] = useState<string | null>(null);
  const [waited, setWaited] = useState(0);

  // While queued for a quick match, poll the ticket once a second (it also keeps the ticket alive).
  useEffect(() => {
    if (!ticket) return;
    let stop = false;
    const t0 = Date.now();
    const poll = setInterval(async () => {
      setWaited(Math.floor((Date.now() - t0) / 1000));
      const res = await fetch(`/api/v1/matchmaking/${ticket}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (stop) return;
      if (json.matchId) router.push(`/duel/${json.matchId}`);
      else if (!res.ok) { setTicket(null); setError("The queue lost your spot. Try again."); }
    }, 1000);
    const leave = () => navigator.sendBeacon?.(`/api/v1/matchmaking/${ticket}`);
    window.addEventListener("pagehide", leave);
    return () => { stop = true; clearInterval(poll); window.removeEventListener("pagehide", leave); };
  }, [ticket, router]);

  const quick = async () => {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/v1/matchmaking", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setError("Couldn't join the queue."); return; }
    if (json.matchId) router.push(`/duel/${json.matchId}`);
    else { setWaited(0); setTicket(json.ticket); }
  };

  const cancel = async () => {
    if (ticket) await fetch(`/api/v1/matchmaking/${ticket}`, { method: "DELETE" });
    setTicket(null);
  };

  const go = async (path: string, body: object) => {
    setBusy(true);
    setError(null);
    const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) { setError(ERR[json.error] ?? "Something went wrong."); setBusy(false); return; }
    router.push(`/duel/${json.id}`);
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-3xl font-bold">Duel</h1>
      <p className="mt-2 text-muted">Same hints, same clock. 5 stations, 5,000 points each. When your opponent locks in, you have 15 seconds.</p>
      <label className="mt-8 block text-sm font-bold">Your name
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="Player" className="mt-1 w-full rounded-[12px] border border-line bg-card px-4 py-3 font-normal" />
      </label>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-[12px] border-t-4 border-stop bg-card p-5 shadow-sm">
          <div className="font-bold">Challenge a friend</div>
          <p className="mt-1 text-sm text-muted">Get a code to send them.</p>
          <button disabled={busy} onClick={() => go("/api/v1/duels", { name })} className="mt-4 w-full rounded-full bg-stop px-4 py-2 font-bold text-white disabled:opacity-50">Create match</button>
        </div>
        <form className="rounded-[12px] border-t-4 border-accent bg-card p-5 shadow-sm" onSubmit={(e) => { e.preventDefault(); go("/api/v1/duels/join", { code, name }); }}>
          <div className="font-bold">Join with a code</div>
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} placeholder="ABC123" aria-label="Match code" className="mt-2 w-full rounded-lg border border-line bg-paper px-3 py-2 text-center font-mono text-lg tracking-widest" />
          <button disabled={busy || code.length < 6} className="mt-3 w-full rounded-full bg-accent px-4 py-2 font-bold text-white disabled:opacity-50">Join</button>
        </form>
      </div>
      <div className="mt-4 rounded-[12px] border-t-4 border-ink bg-card p-5 shadow-sm">
        <div className="font-bold">Quick match</div>
        {ticket ? (
          <div className="mt-2 flex items-center justify-between gap-3 text-sm">
            <span aria-live="polite">Looking for an opponent… {waited}s</span>
            <button onClick={cancel} className="rounded-full border border-line px-4 py-1.5 font-bold">Cancel</button>
          </div>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted">Play the next person who&apos;s looking.</p>
            <button disabled={busy} onClick={quick} className="mt-3 w-full rounded-full bg-ink px-4 py-2 font-bold text-paper disabled:opacity-50">Find an opponent</button>
          </>
        )}
      </div>
      {error && <p className="mt-4 text-sm text-stop">{error}</p>}
    </div>
  );
}
