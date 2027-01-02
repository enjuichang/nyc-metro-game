"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DuelView } from "@/lib/duel/service";
import { readJson } from "@/lib/http";
import { inArea } from "@/lib/cut";
import { getComplexes, getRegion } from "@/lib/region";
import type { ComplexSummary } from "@/lib/types";
import { Pigeon, Rat, Signal, TickerTape } from "./art";
import { Street } from "./Street";
import { GameShell, GameStage, GuessMap, GuessRow, LineStrip } from "./GameStage";
import { MapSlot, PanelProvider, usePanel } from "./GoogleImagery";
import { GuessBox } from "./GuessBox";
import { GuessMatches } from "./GuessMatches";
import { HintCard } from "./HintCard";
import { LineMarkers } from "./LineMarker";
import type { MapPin } from "./GuessMap";

const ERR: Record<string, string> = { forfeited: "You sat out this round.", already_guessed: "You already tried that station this round.", already_locked: "You already locked in this stage.", already_solved: "You already solved this round.", not_playing: "The stage just ended.", not_a_player: "You're watching this match." };

/** Polls the server once a second. The server owns every timer; we only draw countdowns from its clock. */
export function DuelMatch({ id }: { id: string }) {
  const complexes = useMemo(() => getComplexes("nyc"), []);
  const center = getRegion("nyc")!.center;
  const [v, setV] = useState<DuelView | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [picked, setSelected] = useState<ComplexSummary | null>(null);
  const [now, setNow] = useState(0);
  const offset = useRef(0);
  const sending = useRef(false);
  const [copied, setCopied] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  // Remember which stage a reread belongs to, so a new hint always shows itself.
  const [reread, setReread] = useState<{ at: string; step: number } | null>(null);

  const apply = useCallback((json: DuelView, sentAt?: number) => {
    const recv = Date.now();
    // The server stamped serverNow roughly halfway through the round trip.
    offset.current = json.serverNow - (sentAt != null ? (sentAt + recv) / 2 : recv);
    setV(json);
  }, []);
  const finished = v?.status === "finished";
  const reached = v?.round?.hints.length ?? 0;
  const stage = `${v?.round?.no}:${reached}`;
  const showing = reread?.at === stage ? reread.step : reached;
  const shownHint = v?.round?.hints[showing - 1] ?? null;
  const slot = usePanel(shownHint ? [shownHint] : [], shownHint, `${stage}:${showing}`);

  useEffect(() => {
    let stop = false;
    let misses = 0;
    const tick = async () => {
      try {
        const sentAt = Date.now();
        const res = await fetch(`/api/v1/duels/${id}`, { cache: "no-store" });
        const json = await readJson(res);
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

  const area = v?.round?.area ?? null;
  const onMap = complexes.filter((c) => inArea(area, c));
  // A new hint can cut away the station that was picked.
  const selected = picked && inArea(area, picked) ? picked : null;

  const lockInGuess = async () => {
    if (!selected || sending.current) return;
    sending.current = true;
    try {
      const sentAt = Date.now();
      const res = await fetch(`/api/v1/duels/${id}/lock`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ complexId: selected.id }) });
      const json = await readJson(res);
      if (res.ok) { apply(json, sentAt); setSelected(null); setMapOpen(false); setErr(null); } else setErr(ERR[json.error] ?? "Couldn't lock in.");
    } catch {
      setErr("No connection. Try to lock in again.");
    } finally {
      sending.current = false;
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === "INPUT" || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if ((e.key === "l" || e.key === "L") && selected) lockInGuess();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!v) return <p className="p-8 text-lg font-bold">{err ?? "Boarding…"}</p>;

  const me = v.players.find((p) => p.seat === v.mySeat);
  const opp = v.players.find((p) => p.seat !== v.mySeat);
  const secs = (t: number | null) => (t == null ? 0 : Math.max(0, Math.ceil((t - now) / 1000)));

  const hud = (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
      <Player name={me?.name ?? "You"} points={me?.points ?? 5000} label="You" art={<Pigeon className="h-full w-full" />} />
      <div className="text-center">
        <div className="font-display text-lg leading-tight sm:text-2xl">Round {v.round?.no ?? v.lastRound?.no ?? 1} of {v.rounds}</div>
        {v.round && v.round.multiplier > 1 && <div className="font-display text-stop">×{v.round.multiplier} damage</div>}
      </div>
      <Player name={opp?.name ?? "Waiting…"} points={opp?.points ?? 5000} label="Opponent" art={<Rat className="h-full w-full" />} right />
    </div>
  );

  if (v.status === "waiting") {
    return (
      <Notice>
        <p className="font-bold">Send this code to your opponent</p>
        <div className="mt-3 flex justify-center gap-1.5" aria-label={`Code ${v.code}`}>
          {[...(v.code ?? "")].map((ch, i) => <span key={i} aria-hidden className="w-11 border-[3px] border-ink bg-go text-center font-display text-4xl text-white">{ch}</span>)}
        </div>
        <button className="btn mt-5" onClick={async () => { try { await navigator.clipboard.writeText(`Duel me on Next Stop: ${location.origin}/duel?code=${v.code} (code ${v.code})`); setCopied(true); } catch { setErr("Your browser didn't allow copying. Send them the code above."); } }}>{copied ? "Copied!" : "Copy invite"}</button>
        {err && <p className="mt-3 font-bold text-stop" role="alert">{err}</p>}
        <p className="mt-4 text-muted">The match starts as soon as they join.</p>
      </Notice>
    );
  }

  if (v.status === "finished" && !v.lastRound) {
    return (
      <Notice>
        <h1 className="text-4xl">{v.winner === v.mySeat ? "You win!" : "Match over"}</h1>
        <p className="mt-1">{v.winner === v.mySeat ? "Your opponent left the match." : "You were disconnected too many times."}</p>
        <Link href="/duel" className="btn mt-5">Play again</Link>
      </Notice>
    );
  }

  if ((v.status === "reveal" || v.status === "finished") && v.lastRound) {
    return <GameShell hud={hud}><Reveal v={v} complexes={complexes} center={center} nextIn={secs(v.revealEndsAt)} /></GameShell>;
  }
  if (!v.round) return <p className="p-8 text-lg font-bold">Boarding…</p>;

  const r = v.round;
  const canGuess = v.mySeat != null && !r.iForfeited && !r.iSolved && !r.iLocked;
  const rushed = r.opponentLocked && canGuess;
  const left = secs(rushed ? r.lockWindowEndsAt : r.stageEndsAt);
  const status = v.mySeat == null ? "You're watching this match."
    : r.iForfeited ? "You were away too long and sat out this round. You're back for the next one."
    : r.iSolved ? "Solved! Waiting for your opponent."
    : r.iLocked ? "Locked in. Waiting for the stage to close…" : null;

  // On phones the map opens over the whole screen, so the photo behind it has to give way.
  const panel = mapOpen && canGuess ? { ...slot, panel: "map" as const } : slot;

  return (
    <PanelProvider value={panel}>
    <GameShell hud={hud}>
      <GameStage
        mapOpen={mapOpen && canGuess}
        photoChrome="33rem"
        onCloseMap={() => setMapOpen(false)}
        map={<MapSlot><GuessMap complexes={complexes} center={center} area={area} paused={panel.panel === "photos"} interactive={canGuess} pins={[
          ...r.myGuesses.map((g) => ({ id: g.complexId, kind: g.correct ? ("right" as const) : ("wrong" as const) })),
          ...(selected ? [{ id: selected.id, kind: "selected" as const }] : []),
        ]} onPick={setSelected} /></MapSlot>}
        left={
          <>
            <div className={`panel flex items-center gap-4 px-3 py-2 ${rushed ? "!bg-stop text-white" : ""}`} role={rushed ? "alert" : undefined}>
              <Signal go={!rushed && left > 10} seconds={left} className="text-3xl" />
              <div className="font-bold leading-tight">
                {rushed ? "Opponent locked in. Make your guess!" : r.isFinal ? "Final guess" : `Next hint in ${left} seconds`}
              </div>
            </div>
            {v.opponentAwayUntil != null && <p className="panel px-3 py-2" role="status">Opponent is reconnecting… they forfeit this round in {secs(v.opponentAwayUntil)}s.</p>}
            {r.opponentForfeited && <p className="panel px-3 py-2">Your opponent dropped out of this round. Keep going.</p>}
            {r.hints.length > 0 && <div className="panel flex px-3 pb-2 pt-1"><LineStrip total={r.steps} reached={r.hints.length} viewing={showing} onView={(step) => setReread({ at: stage, step })} /></div>}
            {r.hints[showing - 1] && <HintCard key={`${r.no}-${showing}`} hint={r.hints[showing - 1]} step={showing} />}
          </>
        }
        right={
          <>
            {status ? <p className={`panel p-4 text-lg font-bold ${r.iSolved ? "!bg-go text-white" : ""}`}>{status}</p> : (
              <GuessBox complexes={onMap} total={complexes.length} selected={selected} onPick={setSelected} onConfirm={lockInGuess} confirmLabel="Lock in" exclude={r.myGuesses.map((g) => g.complexId)} stop>
                {mapOpen && <div className="flex items-center gap-3 font-bold lg:hidden"><Signal go={!rushed && left > 10} seconds={left} className="text-xl" />{rushed ? "Opponent locked in!" : "Time left"}</div>}
                {!mapOpen && <button className="btn btn-plain w-full !text-base lg:hidden" onClick={() => setMapOpen(true)}>Pick on the map</button>}
              </GuessBox>
            )}
            {err && <p className="panel px-3 py-2 font-bold text-stop" role="alert">{err}</p>}
            {!mapOpen && (r.myGuesses.length > 0 || r.opponentWrong > 0 || r.opponentSolved) && (
              <div className="panel"><ol className="lg:max-h-[min(26rem,45vh)] lg:overflow-y-auto">
                {r.myGuesses.map((g, i) => (
                  <GuessRow key={i} correct={g.correct} name={g.name}>{g.correct ? "That's the one!" : <>Costs you points when the round ends<GuessMatches match={g.match} /></>}</GuessRow>
                ))}
                {r.opponentWrong > 0 && <GuessRow correct={false} name="Opponent">{r.opponentWrong} wrong guess{r.opponentWrong > 1 ? "es" : ""}</GuessRow>}
                {r.opponentSolved && <GuessRow correct name="Opponent">Solved it</GuessRow>}
              </ol></div>
            )}
          </>
        }
      />
    </GameShell>
    </PanelProvider>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <Street className="pb-72 pt-14">
      <div className="panel w-full max-w-md p-6 text-center">{children}</div>
    </Street>
  );
}

/** Health bar. Turns from green to yellow to red as points run out. */
function Player({ name, points, label, art, right }: { name: string; points: number; label: string; art: React.ReactNode; right?: boolean }) {
  const pct = Math.max(0, Math.min(100, (points / 5000) * 100));
  return (
    <div className={`flex min-w-0 items-center gap-3 ${right ? "flex-row-reverse text-right" : ""}`}>
      <span className={`hidden h-[58px] w-[58px] shrink-0 border-[3px] border-ink sm:block ${right ? "bg-[#ffb7a8]" : "bg-[#bfe9c9]"}`}>{art}</span>
      <div className="min-w-0 flex-1">
        <div className={`flex items-baseline justify-between gap-2 ${right ? "flex-row-reverse" : ""}`}>
          <span className="truncate font-bold"><span className="sr-only">{label}: </span>{name}</span>
          <span className="font-display text-xl sm:text-2xl">{points.toLocaleString("en-US")}</span>
        </div>
        <div className={`bar h-6 !flex ${right ? "justify-end" : ""}`}>
          <div className={`transition-[width] duration-700 ease-out motion-reduce:transition-none ${pct > 50 ? "bg-[#3fd06c]" : pct > 20 ? "bg-taxi" : "bg-stop"}`} style={{ width: `${pct}%` }} />
        </div>
      </div>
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
    <GameStage
      mapInFlow
      map={<MapSlot><GuessMap key={lr.no} complexes={complexes} center={center} pins={pins} interactive={false} fitPins /></MapSlot>}
      left={
        <>
          {finished && v.winner != null && v.winner === v.mySeat && <TickerTape />}
          {finished && (
            <div className={`panel p-5 ${v.winner === v.mySeat ? "!bg-taxi" : ""}`}>
              <h1 className="text-4xl">{winnerText}</h1>
              {forfeitText && <p className="mt-1">{forfeitText}</p>}
              {v.ratings?.filter((r) => r.seat === v.mySeat).map((r) => (
                <p key={r.seat} className="mt-1">Rating {r.before} to <span className="font-bold">{r.after}</span> ({r.after >= r.before ? "+" : ""}{r.after - r.before})</p>
              ))}
              {v.mode === "quick" && !v.ratings && <p className="mt-1 text-sm">Sign in on both sides to make quick matches count for ratings.</p>}
              <Link href="/duel" className="btn btn-plain mt-3">Play again</Link>
            </div>
          )}
          <div className="panel drop-in overflow-hidden" style={{ "--a": "var(--go)" } as React.CSSProperties}>
            <div aria-hidden className="awning" />
            <div className="px-5 pb-5 pt-3">
              <p className="font-bold">The station was</p>
              <h2 className="text-3xl leading-tight">{lr.answer?.name}</h2>
              {lr.answer && <div className="mt-2 flex items-center gap-2 text-muted"><LineMarkers ids={lr.answer.lines} size={26} />{lr.answer.borough}</div>}
              <ul className="mt-4 border-t-[3px] border-ink">
                {lr.perSeat.map((p) => (
                  <li key={p.seat} className="flex items-start justify-between gap-3 border-b-2 border-line py-2 last:border-0">
                    <div>
                      <div className="font-bold">{nameOf(p.seat)}</div>
                      <div className="text-sm text-muted">{p.guesses.map((g) => g.name).join(" → ") || (p.forfeited ? "Disconnected" : "No guess")}{p.solvedAt ? ` (solved on hint ${p.solvedAt})` : ""}</div>
                    </div>
                    <span className="font-display text-xl text-stop">−{p.deduction.toLocaleString("en-US")}</span>
                  </li>
                ))}
              </ul>
              {!finished && <p className="mt-2 flex items-center gap-3 font-bold"><Signal go seconds={nextIn} className="text-lg" />until the next round</p>}
            </div>
          </div>
          {finished && (
            <div className="panel p-4">
              <h2 className="text-xl">All rounds</h2>
              <table className="mt-2 w-full text-sm">
                <tbody>
                  {v.history.map((h) => (
                    <tr key={h.no} className="border-t-2 border-line"><td className="py-1.5 pr-2 font-bold">{h.no}</td><td>{h.answer}</td>{h.deductions.map((d, i) => <td key={i} className="pl-2 text-right">−{d.toLocaleString("en-US")}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <details className="space-y-3">
            <summary className="btn btn-plain">This round&apos;s hints</summary>
            {lr.ladder.map((h, i) => <HintCard key={h.typeId} hint={h} step={i + 1} showExplain compact />)}
          </details>
        </>
      }
    />
    </PanelProvider>
  );
}
