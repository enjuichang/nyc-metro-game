"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DuelView } from "@/lib/duel/service";
import { getComplexes, getRegion } from "@/lib/region";
import type { ComplexSummary } from "@/lib/types";
import { MapSlot, PanelProvider, usePanel } from "./GoogleImagery";
import { HintCard } from "./HintCard";
import { LineMarkers } from "./LineMarker";
import { StationSearch } from "./StationSearch";
import type { MapPin } from "./GuessMap";

const GuessMap = dynamic(() => import("./GuessMap").then((m) => m.GuessMap), {
  ssr: false,
  loading: () => <div className="h-full min-h-72 w-full animate-pulse rounded-[12px] bg-line" />,
});

const ERR: Record<string, string> = { forfeited: "You sat out this round.", already_guessed: "You already tried that station this round.", already_locked: "You already locked in this stage.", already_solved: "You already solved this round.", not_playing: "The stage just ended.", not_a_player: "You're watching this match." };

/** Polls the server once a second. The server owns every timer; we only draw countdowns from its clock. */
export function DuelMatch({ id }: { id: string }) {
  const complexes = useMemo(() => getComplexes("nyc"), []);
  const center = getRegion("nyc")!.center;
  const [v, setV] = useState<DuelView | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [selected, setSelected] = useState<ComplexSummary | null>(null);
  const [now, setNow] = useState(0);
  const offset = useRef(0);
  const [copied, setCopied] = useState(false);

  const apply = useCallback((json: DuelView, sentAt?: number) => {
    const recv = Date.now();
    // The server stamped serverNow roughly halfway through the round trip.
    offset.current = json.serverNow - (sentAt != null ? (sentAt + recv) / 2 : recv);
    setV(json);
  }, []);
  const finished = v?.status === "finished";
  const roundHints = v?.round?.hints ?? [];
  const panel = usePanel(roundHints, roundHints[roundHints.length - 1] ?? null, `${v?.round?.no}:${roundHints.length}`);

  useEffect(() => {
    let stop = false;
    let misses = 0;
    const tick = async () => {
      try {
        const sentAt = Date.now();
        const res = await fetch(`/api/v1/duels/${id}`, { cache: "no-store" });
        const json = await res.json();
        if (!stop) {
          if (res.ok) { misses = 0; apply(json, sentAt); setErr(null); }
          // A quick match can be announced a moment before it is saved, so allow a few misses.
          else if (++misses >= 4) setErr(json.error === "not_found" ? "This match doesn't exist." : "Connection problem. Retrying…");
        }
      } catch {
        if (!stop) setErr("Reconnecting…");
      }
    };
    queueMicrotask(tick);
    // Nothing changes after the match ends, so stop polling then.
    const poll = finished ? undefined : setInterval(tick, 1000);
    const clock = setInterval(() => setNow(Date.now() + offset.current), 200);
    return () => { stop = true; clearInterval(poll); clearInterval(clock); };
  }, [id, apply, finished]);

  const lockInGuess = async () => {
    if (!selected) return;
    const sentAt = Date.now();
    const res = await fetch(`/api/v1/duels/${id}/lock`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ complexId: selected.id }) });
    const json = await res.json();
    if (res.ok) { apply(json, sentAt); setSelected(null); setErr(null); } else setErr(ERR[json.error] ?? "Couldn't lock in.");
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === "INPUT") return;
      if ((e.key === "l" || e.key === "L") && selected) lockInGuess();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!v) return <div className="mx-auto max-w-6xl px-4 py-12 text-muted">{err ?? "Boarding…"}</div>;

  const me = v.players.find((p) => p.seat === v.mySeat);
  const opp = v.players.find((p) => p.seat !== v.mySeat);
  const secs = (t: number | null) => (t == null ? 0 : Math.max(0, Math.ceil((t - now) / 1000)));

  return (
    <div>
      <div className="bg-band text-band-text">
        <div className="mx-auto max-w-6xl px-4 pb-4 pt-1">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
            <PointsBar name={me?.name ?? "You"} points={me?.points ?? 5000} label="You" />
            <div className="text-center">
              <div className="text-xs text-white/70">Round</div>
              <div className="text-xl font-bold">{v.round?.no ?? v.lastRound?.no ?? 0}/{v.rounds}</div>
              {v.round && v.round.multiplier > 1 && <div className="text-xs font-bold text-[#ffb35c]">×{v.round.multiplier}</div>}
            </div>
            <PointsBar name={opp?.name ?? "Waiting…"} points={opp?.points ?? 5000} label="Opponent" right />
          </div>
        </div>
      </div>

      {v.status === "waiting" && (
        <div className="mx-auto max-w-xl px-4 py-12 text-center">
          <p className="text-muted">Send this code to your opponent</p>
          <div className="mt-2 font-mono text-5xl font-bold tracking-[0.2em]">{v.code}</div>
          <button className="mt-4 rounded-full border border-line bg-card px-4 py-2 text-sm font-bold" onClick={async () => { await navigator.clipboard.writeText(`Duel me on Next Stop: ${location.origin}/duel?code=${v.code} (code ${v.code})`); setCopied(true); }}>{copied ? "Copied!" : "Copy invite"}</button>
          <p className="mt-6 text-sm text-muted">The match starts as soon as they join.</p>
        </div>
      )}

      {v.status === "playing" && v.round && (
        <PanelProvider value={panel}>
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[1fr_minmax(0,28rem)]">
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold uppercase tracking-wider text-muted">{v.round.isFinal ? "Final guess" : `Hint ${v.round.stage} of ${v.round.steps}`}</div>
              <Ring seconds={secs(v.round.stageEndsAt)} total={v.round.isFinal ? 15 : 30} />
            </div>
            {v.opponentAwayUntil != null && (
              <div className="rounded-[12px] border border-warn bg-card px-4 py-3 text-sm" role="status">
                Opponent is reconnecting… they forfeit this round in {secs(v.opponentAwayUntil)}s.
              </div>
            )}
            {v.round.opponentForfeited && <div className="rounded-[12px] border border-line bg-card px-4 py-3 text-sm">Your opponent dropped out of this round. Keep going.</div>}
            {v.round.opponentLocked && !v.round.iLocked && !v.round.iSolved && (
              <div className="flex items-center justify-between rounded-[12px] bg-stop px-4 py-3 font-bold text-white" role="alert">
                <span>Opponent locked in. Stand clear of the closing doors.</span>
                <span className="text-3xl tabular-nums" aria-live="assertive">{secs(v.round.lockWindowEndsAt)}s</span>
              </div>
            )}
            {v.round.hints.length > 0 && <HintCard key={v.round.hints.length} hint={v.round.hints[v.round.hints.length - 1]} step={v.round.hints.length} />}
            {v.round.hints.length > 1 && (
              <details className="rounded-[12px] border border-line p-3">
                <summary className="cursor-pointer text-sm font-bold text-muted">Earlier hints ({v.round.hints.length - 1})</summary>
                <div className="mt-3 space-y-3">
                  {v.round.hints.slice(0, -1).reverse().map((h, i) => <HintCard key={h.typeId} hint={h} step={v.round!.hints.length - 1 - i} compact />)}
                </div>
              </details>
            )}
          </section>
          <section className="space-y-4 lg:sticky lg:top-4 lg:self-start">
            {v.mySeat == null ? (
              <p className="rounded-[12px] bg-card p-4">You&apos;re watching this match.</p>
            ) : v.round.iForfeited ? (
              <p className="rounded-[12px] bg-card p-4 font-bold">You were away too long and sat out this round. You&apos;re back for the next one.</p>
            ) : v.round.iSolved ? (
              <p className="rounded-[12px] bg-go p-4 font-bold text-white">Solved! Waiting for your opponent.</p>
            ) : v.round.iLocked ? (
              <p className="rounded-[12px] bg-card p-4 font-bold">Locked in. Waiting for the stage to close…</p>
            ) : (
              <>
                <StationSearch complexes={complexes} onPick={setSelected} exclude={v.round.myGuesses.map((g) => g.complexId)} />
                {selected && (
                  <div className="flex items-center justify-between gap-3 rounded-[12px] border-2 border-stop bg-card p-3">
                    <div>
                      <div className="font-bold">{selected.name}</div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-muted"><LineMarkers ids={selected.lines} size={18} />{selected.borough}</div>
                    </div>
                    <button onClick={lockInGuess} className="rounded-full bg-stop px-5 py-2 font-bold text-white">Lock in</button>
                  </div>
                )}
              </>
            )}
            {err && <p className="text-sm text-stop">{err}</p>}
            {(v.round.myGuesses.length > 0 || v.round.opponentWrong > 0 || v.round.opponentSolved) && (
              <ol className="overflow-hidden rounded-[12px] bg-band font-mono text-sm text-band-text">
                {v.round.myGuesses.map((g, i) => (
                  <li key={i} className="flex justify-between gap-3 border-b border-white/10 px-3 py-2 last:border-0">
                    <span className={g.correct ? "text-[#5ee08f]" : "text-[#ffb35c]"}>{g.name}</span>
                    <span className="text-white/80">{g.correct ? "Correct" : `${g.distanceKm.toFixed(1)} km · −${g.penalty}`}</span>
                  </li>
                ))}
                {v.round.opponentWrong > 0 && <li className="px-3 py-2 text-white/70">Opponent: {v.round.opponentWrong} wrong guess{v.round.opponentWrong > 1 ? "es" : ""}</li>}
                {v.round.opponentSolved && <li className="px-3 py-2 text-[#5ee08f]">Opponent solved it</li>}
              </ol>
            )}
            {v.mySeat != null && !v.round.iLocked && !v.round.iSolved && (
              <MapSlot>
                <div className="h-72 lg:h-[24rem]">
                  <GuessMap complexes={complexes} center={center} pins={selected ? [{ id: selected.id, kind: "selected" }] : []} onPick={setSelected} />
                </div>
              </MapSlot>
            )}
          </section>
        </div>
        </PanelProvider>
      )}

      {v.status === "finished" && !v.lastRound && (
        <div className="mx-auto max-w-xl px-4 py-12 text-center">
          <div className="rounded-[12px] bg-band p-6 text-band-text">
            <div className="text-3xl font-bold">{v.winner === v.mySeat ? "You win!" : "Match over"}</div>
            <div className="mt-1 text-sm text-white/70">{v.winner === v.mySeat ? "Your opponent left the match." : "You were disconnected too many times."}</div>
          </div>
          <Link href="/duel" className="mt-6 inline-block rounded-full bg-stop px-5 py-2 font-bold text-white">Play again</Link>
        </div>
      )}

      {(v.status === "reveal" || v.status === "finished") && v.lastRound && (
        <Reveal v={v} complexes={complexes} center={center} nextIn={secs(v.revealEndsAt)} />
      )}
    </div>
  );
}

function PointsBar({ name, points, label, right }: { name: string; points: number; label: string; right?: boolean }) {
  const pct = Math.max(0, Math.min(100, (points / 5000) * 100));
  return (
    <div className={right ? "text-right" : ""}>
      <div className="text-xs text-white/70">{label}</div>
      <div className="truncate font-bold">{name}</div>
      <div className={`mt-1 flex h-3 overflow-hidden rounded-full bg-white/15 ${right ? "justify-end" : ""}`}>
        <div className="h-3 rounded-full bg-white transition-[width] duration-700 ease-out" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-1 text-lg font-bold tabular-nums">{points.toLocaleString("en-US")}</div>
    </div>
  );
}

function Ring({ seconds, total }: { seconds: number; total: number }) {
  const r = 18, c = 2 * Math.PI * r;
  const frac = Math.min(1, seconds / total);
  return (
    <div className="relative h-12 w-12" aria-label={`${seconds} seconds left`}>
      <svg viewBox="0 0 44 44" className="h-12 w-12 -rotate-90">
        <circle cx="22" cy="22" r={r} fill="none" stroke="var(--line)" strokeWidth="4" />
        <circle cx="22" cy="22" r={r} fill="none" stroke={seconds <= 5 ? "var(--stop)" : "var(--accent)"} strokeWidth="4" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} strokeLinecap="round" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-bold tabular-nums">{seconds}</span>
    </div>
  );
}

function Reveal({ v, complexes, center, nextIn }: { v: DuelView; complexes: ComplexSummary[]; center: [number, number]; nextIn: number }) {
  const lr = v.lastRound!;
  const panel = usePanel(lr.ladder, null, lr.no);
  const pins: MapPin[] = [
    ...lr.perSeat.flatMap((p) => p.guesses.filter((g) => g.id !== lr.answer?.id).map((g) => ({ id: g.id, kind: "wrong" as const }))),
    ...(lr.answer ? [{ id: lr.answer.id, kind: "answer" as const }] : []),
  ];
  const nameOf = (seat: number) => (seat === v.mySeat ? "You" : v.players.find((p) => p.seat === seat)?.name ?? "Opponent");
  const finished = v.status === "finished";
  const winnerText = v.winner == null ? "It's a tie" : v.winner === v.mySeat ? "You win!" : `${nameOf(v.winner)} wins`;
  const forfeitText = v.endedBy === "forfeit" ? (v.winner === v.mySeat ? "Your opponent left the match." : "You were disconnected too many times.") : null;
  return (
    <PanelProvider value={panel}>
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[1fr_minmax(0,28rem)]">
      <section className="space-y-4">
        {finished && (
          <div className="rounded-[12px] bg-band p-6 text-center text-band-text">
            <div className="text-3xl font-bold">{winnerText}</div>
            {forfeitText && <div className="mt-1 text-sm text-white/70">{forfeitText}</div>}
            {v.ratings?.filter((r) => r.seat === v.mySeat).map((r) => (
              <div key={r.seat} className="mt-2 text-sm">Rating {r.before} → <span className="font-bold">{r.after}</span> ({r.after >= r.before ? "+" : ""}{r.after - r.before})</div>
            ))}
            {v.mode === "quick" && !v.ratings && <div className="mt-2 text-xs text-white/60">Sign in on both sides to make quick matches count for ratings.</div>}
          </div>
        )}
        <div className="rounded-[12px] bg-card p-5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-muted">Round {lr.no}{lr.multiplier > 1 ? ` · ×${lr.multiplier}` : ""} · the station was</div>
          <div className="mt-1 text-2xl font-bold">{lr.answer?.name}</div>
          {lr.answer && <div className="mt-2 flex items-center gap-2 text-sm text-muted"><LineMarkers ids={lr.answer.lines} />{lr.answer.borough}</div>}
          <table className="mt-4 w-full text-sm">
            <thead className="text-xs uppercase text-muted"><tr><th className="text-left">Player</th><th className="text-left">Guesses</th><th className="text-right">Points lost</th></tr></thead>
            <tbody>
              {lr.perSeat.map((p) => (
                <tr key={p.seat} className="border-t border-line align-top">
                  <td className="py-2 font-bold">{nameOf(p.seat)}</td>
                  <td className="py-2">{p.guesses.map((g) => g.name).join(" → ") || (p.forfeited ? "Disconnected" : "No guess")}{p.solvedAt ? ` (solved on hint ${p.solvedAt})` : ""}</td>
                  <td className="py-2 text-right font-bold text-stop">−{p.deduction.toLocaleString("en-US")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!finished && <p className="mt-4 text-sm text-muted">Next round in {nextIn}s</p>}
        </div>
        {finished && (
          <div className="rounded-[12px] bg-card p-5 shadow-sm">
            <h2 className="font-bold">All rounds</h2>
            <table className="mt-2 w-full text-sm">
              <tbody>
                {v.history.map((h) => (
                  <tr key={h.no} className="border-t border-line"><td className="py-1">{h.no}</td><td>{h.answer}</td>{h.deductions.map((d, i) => <td key={i} className="text-right">−{d}</td>)}</tr>
                ))}
              </tbody>
            </table>
            <Link href="/duel" className="mt-4 inline-block rounded-full bg-stop px-5 py-2 font-bold text-white">Play again</Link>
          </div>
        )}
        <details className="rounded-[12px] border border-line p-3">
          <summary className="cursor-pointer text-sm font-bold text-muted">This round&apos;s hints</summary>
          <div className="mt-3 space-y-3">{lr.ladder.map((h, i) => <HintCard key={h.typeId} hint={h} step={i + 1} showExplain compact />)}</div>
        </details>
      </section>
      <section className="lg:sticky lg:top-4 lg:self-start">
        <MapSlot>
          <div className="h-80 lg:h-[28rem]">
            <GuessMap key={lr.no} complexes={complexes} center={center} pins={pins} interactive={false} fitPins />
          </div>
        </MapSlot>
      </section>
    </div>
    </PanelProvider>
  );
}
