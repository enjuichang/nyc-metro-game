"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getComplexes } from "@/lib/region";
import type { ComplexSummary, DailyView } from "@/lib/types";
import { DAILY, hintMultiplier } from "@/lib/scoring";
import { GameShell, GameStage, GuessLog, GuessMap, LineStrip } from "./GameStage";
import { GuessBox } from "./GuessBox";
import { HintCard } from "./HintCard";
import { LineMarkers } from "./LineMarker";
import type { MapPin } from "./GuessMap";

const ERRORS: Record<string, string> = {
  already_guessed: "You already guessed that station.",
  finished: "This round is over.",
  no_more_hints: "That was the last hint.",
};

export function DailyGame({ region, gameName, center }: { region: string; gameName: string; center: [number, number] }) {
  const complexes = useMemo(() => getComplexes(region), [region]);
  const [view, setView] = useState<DailyView | null>(null);
  const [selected, setSelected] = useState<ComplexSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [reread, setReread] = useState<number | null>(null);

  const call = useCallback(
    async (action: string, body?: object) => {
      setBusy(true);
      setError(null);
      try {
        const res = await fetch(`/api/v1/daily/${region}/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
        const json = await res.json();
        if (!res.ok) throw new Error(ERRORS[json.error] ?? "Something went wrong. Try again.");
        setView(json);
        setReread(null);
        return json as DailyView;
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [region],
  );

  useEffect(() => {
    // Defer so the request starts after mount, not synchronously inside the effect.
    queueMicrotask(() => void call("start"));
  }, [call]);

  const submitGuess = useCallback(async () => {
    if (!selected) return;
    await call("guess", { complexId: selected.id });
    setSelected(null);
    setMapOpen(false);
  }, [call, selected]);

  const canReveal = !!view && !view.finished && view.hints.length < view.totalSteps;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === "INPUT") return;
      if ((e.key === "h" || e.key === "H") && canReveal && !busy) call("reveal");
      if (e.key === "Enter" && selected && !busy) submitGuess();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canReveal, busy, call, selected, submitGuess]);

  if (!view) {
    return <p className="p-8 text-lg font-bold">{error ?? "Boarding…"}</p>;
  }

  const k = view.hints.length;
  const showing = reread ?? k;
  const pins: MapPin[] = [
    ...view.guesses.map((g) => ({ id: g.complexId, kind: g.correct ? ("right" as const) : ("wrong" as const) })),
    ...(selected ? [{ id: selected.id, kind: "selected" as const }] : []),
    ...(view.result ? [{ id: view.result.answer.id, kind: "answer" as const }] : []),
  ];
  const guessed = view.guesses.map((g) => g.complexId);

  const worth = (n: number) => Math.round(DAILY.maxScore * hintMultiplier(n, view.totalSteps)).toLocaleString("en-US");
  const dateText = new Date(view.date + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric" });

  if (view.finished && view.result) return <Result view={view} gameName={gameName} dateText={dateText} map={<GuessMap region={region} complexes={complexes} center={center} pins={pins} interactive={false} fitPins />} />;

  return (
    <GameShell hud={
        <div className="flex flex-wrap items-center gap-x-8 gap-y-1">
          <div className="leading-tight">
            <h1 className="text-xl">{gameName} #{view.puzzleNo}</h1>
            <div className="text-sm text-muted">{dateText}</div>
          </div>
          <div className="order-last flex w-full lg:order-none lg:w-auto lg:max-w-xl lg:flex-1">
            <LineStrip total={view.totalSteps} reached={k} viewing={showing} onView={(n) => setReread(n === k ? null : n)} />
          </div>
          <div className="ml-auto text-right leading-tight">
            <div className="font-display text-2xl">{worth(k)}</div>
            <div className="text-sm text-muted">points if you get it now</div>
          </div>
        </div>
      }>
      <GameStage
        mapOpen={mapOpen}
        onCloseMap={() => setMapOpen(false)}
        map={<GuessMap region={region} complexes={complexes} center={center} pins={pins} onPick={setSelected} />}
        left={
          <>
            <HintCard key={showing} hint={view.hints[showing - 1]} step={showing} />
            <div className="flex flex-wrap items-center gap-3">
              {canReveal
                ? <button onClick={() => call("reveal")} disabled={busy} className="btn">Next hint, for {worth(k + 1)}</button>
                : <p className="panel px-3 py-1.5 font-bold">That&apos;s every hint. Take your best guess.</p>}
              {reread && <button onClick={() => setReread(null)} className="btn btn-plain">Back to hint {k}</button>}
            </div>
          </>
        }
        right={
          <>
            <GuessBox complexes={complexes} selected={selected} onPick={setSelected} onConfirm={submitGuess} confirmLabel="Guess" busy={busy} exclude={guessed}>
              {error && <p className="text-sm font-bold text-stop" role="alert">{error}</p>}
              <div className="flex items-center justify-between gap-3 text-sm font-bold">
                <span>{view.maxAttempts - view.guesses.length} of {view.maxAttempts} guesses left</span>
                {!mapOpen && <button className="btn btn-plain !text-base lg:hidden" onClick={() => setMapOpen(true)}>Pick on the map</button>}
              </div>
            </GuessBox>
            {view.guesses.length > 0 && !mapOpen && <GuessLog guesses={view.guesses} />}
          </>
        }
      />
    </GameShell>
  );
}

function Result({ view, gameName, dateText, map }: { view: DailyView; gameName: string; dateText: string; map: React.ReactNode }) {
  const r = view.result!;
  const [shown, setShown] = useState(0);
  const [copied, setCopied] = useState(false);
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
      try { await navigator.share({ text }); return; } catch { /* fall back to copy */ }
    }
    await navigator.clipboard.writeText(text);
    setCopied(true);
  };

  return (
    <GameShell hud={
        <h1 className="text-xl">{gameName} #{view.puzzleNo} <span className="font-sans text-sm text-muted">{dateText}</span></h1>
      }>
      <GameStage
        mapInFlow
        map={map}
        left={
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
                    <span className="mt-1.5 block h-4 w-44 border-2 border-ink bg-white"><span className="block h-full bg-taxi" style={{ width: `${(shown / 5000) * 100}%` }} /></span>
                  </div>
                  <button onClick={share} className="btn">{copied ? "Copied!" : "Share"}</button>
                </div>
              </div>
            </div>
            <h2 className="panel inline-block px-3 pb-0.5 pt-1.5 text-xl">All the hints</h2>
            {r.ladder.map((h, i) => (
              <HintCard key={h.typeId} hint={h} step={i + 1} showExplain compact />
            ))}
          </>
        }
        right={view.guesses.length > 0 && <GuessLog guesses={view.guesses} />}
      />
    </GameShell>
  );
}
