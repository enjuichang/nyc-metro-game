"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Pigeon, Rat } from "./art";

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
    <div className="street-scene flex flex-1 flex-col items-center px-4 pb-72 pt-8">
      <div className="flex items-end gap-4">
        <Pigeon className="h-20 w-20" />
        <h1 className="outlined pb-2 text-6xl leading-none sm:text-7xl">Duel</h1>
        <Rat className="h-20 w-20" />
      </div>
      <p className="mt-3 max-w-lg text-center font-bold">Same hints, same clock, 5 stations, 5,000 points each. When your opponent locks in, you have 15 seconds.</p>
      <div className="panel mt-6 w-full max-w-2xl overflow-hidden" style={{ "--a": "var(--stop)" } as React.CSSProperties}>
        <div aria-hidden className="awning" />
        <div className="p-5 pt-3">
          <label className="block font-bold">Your name
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="Player" className="field mt-1 font-normal" />
          </label>
          <div className="mt-5">
            {ticket ? (
              <div className="flex items-center justify-between gap-3">
                <span aria-live="polite" className="font-bold">Looking for an opponent… {waited}s</span>
                <button onClick={cancel} className="btn btn-plain">Cancel</button>
              </div>
            ) : (
              <button disabled={busy} onClick={quick} className="btn w-full !text-2xl">Find an opponent</button>
            )}
          </div>
          <div className="mt-5 grid gap-5 border-t-[3px] border-ink pt-4 sm:grid-cols-2">
            <div className="flex flex-col">
              <h2 className="text-xl">Challenge a friend</h2>
              <p className="flex-1 text-muted">Get a code to send them.</p>
              <button disabled={busy} onClick={() => go("/api/v1/duels", { name })} className="btn btn-stop mt-3 w-full">Create match</button>
            </div>
            <form className="flex flex-col" onSubmit={(e) => { e.preventDefault(); go("/api/v1/duels/join", { code, name }); }}>
              <h2 className="text-xl">Join with a code</h2>
              <div className="mt-auto flex gap-2 pt-3">
                <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} placeholder="ABC123" aria-label="Match code" className="field min-w-0 !py-1.5 text-center font-display tracking-widest" />
                <button disabled={busy || code.length < 6} className="btn btn-go">Join</button>
              </div>
            </form>
          </div>
          {error && <p className="mt-4 font-bold text-stop" role="alert">{error}</p>}
        </div>
      </div>
    </div>
  );
}
