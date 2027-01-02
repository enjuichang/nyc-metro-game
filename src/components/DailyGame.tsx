"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { readJson } from "@/lib/http";
import { inArea } from "@/lib/cut";
import { getComplexes } from "@/lib/region";
import type { ComplexSummary, DailyResult, DailyView } from "@/lib/types";
import { DAILY, hintMultiplier } from "@/lib/scoring";
import { Meter, TickerTape, Token } from "./art";
import { GameShell, GameStage, GuessLog, GuessMap, LineStrip } from "./GameStage";
import { MapSlot, PanelProvider, usePanel } from "./GoogleImagery";
import { GuessBox } from "./GuessBox";
import { HintCard } from "./HintCard";
import { LineMarkers } from "./LineMarker";
import type { MapPin } from "./GuessMap";

const ERRORS: Record<string, string> = {
  already_guessed: "You already guessed that station.",
  finished: "This round is over.",
  no_more_hints: "That was the last hint.",
  puzzle_closed: "This puzzle has closed.",
};

export function DailyGame({ region, gameName, center, date, past }: { region: string; gameName: string; center: [number, number]; /** One exact day, from the archive. Left out for the daily. */ date?: string; past?: boolean }) {
  const complexes = useMemo(() => getComplexes(region), [region]);
  const [view, setView] = useState<DailyView | null>(null);
  const [picked, setSelected] = useState<ComplexSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [reread, setReread] = useState<number | null>(null);

  const call = useCallback(
    async (action: string, body?: object) => {
      setBusy(true);
      setError(null);
      try {
        const res = await fetch(`/api/v1/daily/${region}/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, date }) });
        const json = await readJson(res);
        if (!res.ok) throw new Error(ERRORS[json.error] ?? "The game couldn't load or save your progress. Try again in a moment.");
        setView(json);
        setReread(null);
        return json as DailyView;
      } catch (e) {
        // fetch itself throws a TypeError when there's no connection.
        setError(e instanceof TypeError ? "No connection. Check your internet and try again." : (e as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [region, date],
  );

  useEffect(() => {
    // Defer so the request starts after mount, not synchronously inside the effect.
    queueMicrotask(() => void call("start"));
  }, [call]);

  const area = view?.area ?? null;
  const onMap = useMemo(() => complexes.filter((c) => inArea(area, c)), [complexes, area]);
  // A new hint can cut away the station that was picked.
  const selected = picked && inArea(area, picked) ? picked : null;

  const submitGuess = useCallback(async () => {
    if (!selected) return;
    // Keep the pick when the guess didn't go through, so it can be sent again.
    if (!(await call("guess", { complexId: selected.id }))) return;
    setSelected(null);
    setMapOpen(false);
  }, [call, selected]);

  const k = view?.hints.length ?? 0;
  const showing = reread ?? k;
  const done = view?.finished ? view.result : undefined;
  const hint = view?.hints[showing - 1] ?? null;
  const slot = usePanel(done ? done.ladder : hint ? [hint] : [], done ? null : hint, done ? "result" : `${k}:${showing}`);
  // On phones the map opens over the whole screen, so the photo behind it has to give way.
  const panel = mapOpen && !done ? { ...slot, panel: "map" as const } : slot;

  const canReveal = !!view && !view.finished && view.hints.length < view.totalSteps;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const on = document.activeElement?.tagName;
      if (on === "INPUT" || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if ((e.key === "h" || e.key === "H") && canReveal && !busy) call("reveal");
      if (e.key === "Enter" && on !== "BUTTON" && on !== "A" && on !== "SUMMARY" && selected && !busy) submitGuess();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canReveal, busy, call, selected, submitGuess]);

  if (!view) {
    return (
      <div className="p-8 text-lg font-bold" role={error ? "alert" : undefined}>
        <p>{error ?? "Boarding…"}</p>
        {error && <button onClick={() => call("start")} disabled={busy} className="btn mt-4">Try again</button>}
      </div>
    );
  }

  const pins: MapPin[] = [
    ...view.guesses.map((g) => ({ id: g.complexId, kind: g.correct ? ("right" as const) : ("wrong" as const) })),
    ...(selected ? [{ id: selected.id, kind: "selected" as const }] : []),
    ...(view.result ? [{ id: view.result.answer.id, kind: "answer" as const }] : []),
  ];
  // The last hint leaves one guess, whatever is left of the three.
  const guessesLeft = canReveal ? view.maxAttempts - view.guesses.length : Math.min(1, view.maxAttempts - view.guesses.length);
  const guessed = view.guesses.map((g) => g.complexId);

  const worth = (n: number) => Math.round(DAILY.maxScore * hintMultiplier(n, view.totalSteps)).toLocaleString("en-US");
  const dateText = new Date(view.date + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric" }) + (past ? ", from the archive" : "");

  return (
    <PanelProvider value={panel}>
    <GameShell hud={done ? (
        <h1 className="text-xl">{gameName} #{view.puzzleNo} <span className="font-sans text-sm text-muted">{dateText}</span></h1>
      ) : (
        <div className="flex flex-wrap items-center gap-x-8 gap-y-1">
          <div className="leading-tight">
            <h1 className="text-xl">{gameName} #{view.puzzleNo}</h1>
            <div className="text-sm text-muted">{dateText}</div>
          </div>
          <div className="order-last flex w-full lg:order-none lg:w-auto lg:max-w-3xl lg:flex-1">
            <LineStrip total={view.totalSteps} reached={k} viewing={showing} onView={(n) => setReread(n === k ? null : n)} />
          </div>
          <div className="ml-auto"><Meter value={worth(k)} label="Points if you get it now" /></div>
        </div>
      )}>
      {done?.solved && <TickerTape />}
      <GameStage
        mapOpen={mapOpen && !done}
        mapInFlow={!!done}
        photoChrome={done ? undefined : "26rem"}
        onCloseMap={() => setMapOpen(false)}
        // The same map stays mounted through the result, so it flies to the answer.
        map={<MapSlot><GuessMap region={region} complexes={complexes} center={center} pins={pins} area={area} paused={panel.panel === "photos"} onPick={setSelected} interactive={!done} fitPins={!!done} /></MapSlot>}
        left={done ? <ResultPanel r={done} region={region} /> : (
          <>
            <HintCard key={showing} hint={view.hints[showing - 1]} step={showing} />
            <div className="flex flex-wrap items-center gap-3">
              {canReveal
                ? <button onClick={() => call("reveal")} disabled={busy} className="btn">Next hint, for {worth(k + 1)}</button>
                : <p className="panel px-3 py-1.5 font-bold">That&apos;s every hint. You have one guess.</p>}
              {reread && <button onClick={() => setReread(null)} className="btn btn-plain">Back to hint {k}</button>}
            </div>
          </>
        )}
        right={done ? view.guesses.length > 0 && <GuessLog guesses={view.guesses} /> : (
          <>
            <GuessBox complexes={onMap} total={complexes.length} selected={selected} onPick={setSelected} onConfirm={submitGuess} confirmLabel="Guess" busy={busy} exclude={guessed}>
              {error && <p className="text-sm font-bold text-stop" role="alert">{error}</p>}
              <div className="flex items-center justify-between gap-3 text-sm font-bold">
                <span className="flex items-center gap-1.5">
                  {Array.from({ length: view.maxAttempts }, (_, i) => <Token key={i} spent={i >= guessesLeft} className="h-8 w-8" />)}
                  <span className="ml-1 max-sm:sr-only">{guessesLeft} {guessesLeft === 1 ? "guess" : "guesses"} left</span>
                </span>
                {!mapOpen && <button className="btn btn-plain whitespace-nowrap !text-base lg:hidden" onClick={() => setMapOpen(true)}>Pick on the map</button>}
              </div>
            </GuessBox>
            {view.guesses.length > 0 && !mapOpen && <GuessLog guesses={view.guesses} />}
          </>
        )}
      />
    </GameShell>
    </PanelProvider>
  );
}

function ResultPanel({ r, region }: { r: DailyResult; region: string }) {
  const [shown, setShown] = useState(0);
  const [copied, setCopied] = useState(false);
  /** The result as text to copy by hand, when the browser won't let us copy it. */
  const [refused, setRefused] = useState<string | null>(null);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = reduce ? 1 : Math.min((t - t0) / 900, 1);
      setShown(Math.round(r.score * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [r.score]);

  const share = async () => {
    const text = `${r.shareText}\n${location.origin}`;
    if (navigator.share) {
      try { await navigator.share({ text }); return; } catch (e) { if ((e as Error).name === "AbortError") return; /* otherwise copy */ }
    }
    try { await navigator.clipboard.writeText(text); setCopied(true); } catch { setRefused(text); }
  };

  return (
    <>
      <div className="panel drop-in overflow-hidden" style={{ "--a": r.solved ? "var(--go)" : "var(--stop)" } as React.CSSProperties}>
        <div aria-hidden className="awning" />
        <div className="px-5 pb-5 pt-3">
          <p className="font-bold">{r.solved ? `You got it on hint ${r.hintsUsed}!` : "Not this time. It was"}</p>
          <h2 className="text-3xl leading-tight">{r.answer.name}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <LineMarkers ids={r.answer.lines} size={26} />
            <span className="text-muted">{[r.neighborhood, r.answer.borough].filter(Boolean).join(", ")}</span>
          </div>
          <div className="mt-4 flex items-end justify-between gap-3 border-t-[3px] border-ink pt-3">
            <div>
              <div className="font-display text-6xl leading-none">{shown.toLocaleString("en-US")}</div>
              <div className="mt-1 text-sm text-muted">out of 5,000</div>
              <span className="mt-1.5 bar h-5 w-44"><span className="bg-taxi" style={{ width: `${(shown / 5000) * 100}%` }} /></span>
            </div>
            <button onClick={share} className="btn">{copied ? "Copied!" : "Share"}</button>
          </div>
          {refused && <textarea readOnly rows={3} value={refused} aria-label="Your result, to copy" onFocus={(e) => e.target.select()} className="field mt-3 text-sm" />}
        </div>
      </div>
      <div><Link href={`/archive/${region}`} className="btn btn-plain">Play a past day</Link></div>
      <h2 className="panel inline-block px-3 pb-0.5 pt-1.5 text-xl">All the hints</h2>
      {r.ladder.map((h, i) => (
        <HintCard key={h.typeId} hint={h} step={i + 1} showExplain compact />
      ))}
    </>
  );
}
