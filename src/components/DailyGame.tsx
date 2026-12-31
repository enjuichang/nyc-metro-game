"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getComplexes } from "@/lib/region";
import type { ComplexSummary, DailyView, GuessFeedback } from "@/lib/types";
import { MapSlot, PanelProvider, usePanel } from "./GoogleImagery";
import { HintCard } from "./HintCard";
import { LineMarkers } from "./LineMarker";
import { StationSearch } from "./StationSearch";
import type { MapPin } from "./GuessMap";

const GuessMap = dynamic(() => import("./GuessMap").then((m) => m.GuessMap), {
  ssr: false,
  loading: () => <div className="h-full min-h-72 w-full animate-pulse rounded-[12px] bg-line" />,
});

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
  const [showMap, setShowMap] = useState(false);

  const call = useCallback(
    async (action: string, body?: object) => {
      setBusy(true);
      setError(null);
      try {
        const res = await fetch(`/api/v1/daily/${region}/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
        const json = await res.json();
        if (!res.ok) throw new Error(ERRORS[json.error] ?? "Something went wrong. Try again.");
        setView(json);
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
  }, [call, selected]);

  const step = view?.hints.length ?? 0;
  const panel = usePanel(view?.hints ?? [], view?.hints[step - 1] ?? null, step);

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
    return <div className="mx-auto max-w-6xl px-4 py-12 text-muted">{error ?? "Boarding…"}</div>;
  }

  const k = view.hints.length;
  const current = view.finished ? null : view.hints[k - 1];
  const earlier = view.finished ? [] : view.hints.slice(0, -1).reverse();
  const pins: MapPin[] = [
    ...view.guesses.map((g) => ({ id: g.complexId, kind: g.correct ? ("right" as const) : ("wrong" as const) })),
    ...(selected ? [{ id: selected.id, kind: "selected" as const }] : []),
    ...(view.result ? [{ id: view.result.answer.id, kind: "answer" as const }] : []),
  ];
  const guessed = view.guesses.map((g) => g.complexId);

  return (
    <div>
      <div className="bg-band text-band-text">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 pb-4 pt-1">
          <div>
            <div className="text-2xl font-bold">{gameName} #{view.puzzleNo}</div>
            <div className="text-sm text-white/70">{new Date(view.date + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</div>
          </div>
          {!view.finished && (
            <div className="flex items-center gap-4">
              <div aria-label={`Hint ${k} of ${view.totalSteps}`}>
                <div className="text-xs text-white/70">Hint {k} of {view.totalSteps}</div>
                <div className="mt-1 flex gap-1">
                  {Array.from({ length: view.totalSteps }, (_, i) => (
                    <span key={i} className={`h-2.5 w-2.5 rounded-full ${i < k ? "bg-white" : "bg-white/25"}`} />
                  ))}
                </div>
              </div>
              <div className="rounded-full bg-white/10 px-3 py-1 text-lg font-bold" title="Score multiplier">×{view.multiplier.toFixed(2)}</div>
            </div>
          )}
        </div>
      </div>

      {view.finished && view.result ? (
        <Result view={view} complexes={complexes} center={center} pins={pins} />
      ) : (
        <PanelProvider value={panel}>
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[1fr_minmax(0,28rem)]">
          <section className="space-y-4" aria-live="polite">
            {current && <HintCard key={k} hint={current} step={k} />}
            {earlier.length > 0 && (
              <details className="rounded-[12px] border border-line p-3" open={k <= 3}>
                <summary className="cursor-pointer text-sm font-bold text-muted">Earlier hints ({earlier.length})</summary>
                <div className="mt-3 space-y-3">
                  {earlier.map((h, i) => (
                    <HintCard key={h.typeId} hint={h} step={k - 1 - i} compact />
                  ))}
                </div>
              </details>
            )}
          </section>

          <section className="space-y-4 lg:sticky lg:top-4 lg:self-start">
            <StationSearch complexes={complexes} onPick={setSelected} disabled={busy} exclude={guessed} />
            {selected && (
              <div className="flex items-center justify-between gap-3 rounded-[12px] border-2 border-accent bg-card p-3">
                <div>
                  <div className="font-bold">{selected.name}</div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-muted"><LineMarkers ids={selected.lines} size={18} />{selected.borough}</div>
                </div>
                <button onClick={submitGuess} disabled={busy} className="rounded-full bg-accent px-5 py-2 font-bold text-white disabled:opacity-50">Guess</button>
              </div>
            )}
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2">
                Guesses
                {Array.from({ length: view.maxAttempts }, (_, i) => (
                  <span key={i} className={`h-3.5 w-3.5 rounded-full border-2 ${i < view.guesses.length ? "border-stop bg-stop" : "border-muted"}`} />
                ))}
              </span>
              <button onClick={() => call("reveal")} disabled={!canReveal || busy} className="rounded-full border border-line bg-card px-4 py-2 font-bold disabled:opacity-40">
                {canReveal ? `Reveal next hint (×${nextMult(view).toFixed(2)})` : "No more hints"}
              </button>
            </div>
            {error && <p className="text-sm text-stop">{error}</p>}
            {view.guesses.length > 0 && <Departures guesses={view.guesses} />}
            <button className="text-sm font-bold text-accent lg:hidden" onClick={() => { if (!showMap) panel.show("map"); setShowMap(!showMap); }}>{showMap ? "Hide map" : "Pick on the map"}</button>
            <div className={`${showMap ? "block" : "hidden"} lg:block`}>
              <MapSlot>
                <div className="h-80 lg:h-[26rem]">
                  <GuessMap complexes={complexes} center={center} pins={pins} onPick={setSelected} />
                </div>
              </MapSlot>
            </div>
          </section>
        </div>
        </PanelProvider>
      )}
    </div>
  );
}

const MULTS = [1.0, 0.9, 0.78, 0.66, 0.54, 0.42, 0.3, 0.2];
const nextMult = (v: DailyView) => MULTS[Math.min(v.hints.length, MULTS.length - 1)];

const ARROWS: Record<string, string> = { N: "↑", NE: "↗", E: "→", SE: "↘", S: "↓", SW: "↙", W: "←", NW: "↖" };

function Departures({ guesses }: { guesses: GuessFeedback[] }) {
  return (
    <ol className="overflow-hidden rounded-[12px] bg-band font-mono text-sm text-band-text">
      {guesses.map((g) => (
        <li key={g.complexId} className="flex items-center justify-between gap-3 border-b border-white/10 px-3 py-2 last:border-0">
          <span className={`font-bold ${g.correct ? "text-[#5ee08f]" : "text-[#ffb35c]"}`}>{g.name}</span>
          <span className="whitespace-nowrap text-white/80">
            {g.correct ? "Correct" : <>{g.distanceKm.toFixed(1)} km {ARROWS[g.compass]} · {g.stopsAway ?? "?"} stops · {g.sharesLine ? "shares a line" : "no shared line"}</>}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Result({ view, complexes, center, pins }: { view: DailyView; complexes: ComplexSummary[]; center: [number, number]; pins: MapPin[] }) {
  const r = view.result!;
  const [shown, setShown] = useState(0);
  const [copied, setCopied] = useState(false);
  const panel = usePanel(r.ladder, null, "result");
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
    <PanelProvider value={panel}>
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[1fr_minmax(0,28rem)]">
      <section className="space-y-4">
        <div className={`rounded-[12px] bg-card p-6 shadow-sm ${r.solved ? "pulse-go" : ""}`}>
          <div className="text-sm font-bold uppercase tracking-wider text-muted">{r.solved ? `Solved on hint ${r.hintsUsed}` : "Not this time"}</div>
          <div className="mt-1 text-5xl font-bold">{shown.toLocaleString("en-US")}</div>
          <div className="text-sm text-muted">out of 5,000</div>
          <div className="mt-5 border-t border-line pt-4">
            <div className="text-xs font-bold uppercase tracking-wider text-muted">The station was</div>
            <div className="mt-1 text-2xl font-bold">{r.answer.name}</div>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted">
              <LineMarkers ids={r.answer.lines} size={24} />
              <span>{[r.neighborhood, r.answer.borough].filter(Boolean).join(", ")}</span>
            </div>
          </div>
          <pre className="mt-5 whitespace-pre-wrap rounded-lg bg-paper p-3 text-sm">{r.shareText}</pre>
          <button onClick={share} className="mt-3 rounded-full bg-accent px-5 py-2 font-bold text-white">{copied ? "Copied!" : "Share result"}</button>
        </div>
        {view.guesses.length > 0 && <Departures guesses={view.guesses} />}
        <h2 className="pt-2 text-xl font-bold">The full hint ladder</h2>
        <div className="space-y-3">
          {r.ladder.map((h, i) => (
            <HintCard key={h.typeId} hint={h} step={i + 1} showExplain compact />
          ))}
        </div>
      </section>
      <section className="lg:sticky lg:top-4 lg:self-start">
        <MapSlot>
          <div className="h-96 lg:h-[32rem]">
            <GuessMap complexes={complexes} center={center} pins={pins} interactive={false} fitPins />
          </div>
        </MapSlot>
      </section>
    </div>
    </PanelProvider>
  );
}
