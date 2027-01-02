"use client";
import dynamic from "next/dynamic";
import type { GuessFeedback } from "@/lib/types";
import { GuessMatches } from "./GuessMatches";
import { Direction, Signal, Train } from "./art";

export const GuessMap = dynamic(() => import("./GuessMap").then((m) => m.GuessMap), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-sky" />,
});

/**
 * The play area. On wide screens the map fills it and both columns float on top.
 * On phones the columns stack, and the map opens full screen with the guess box under it.
 */
export function GameStage({ map, left, right, mapOpen = false, onCloseMap, mapInFlow = false, photoChrome }: {
  map: React.ReactNode;
  left: React.ReactNode;
  right?: React.ReactNode;
  mapOpen?: boolean;
  onCloseMap?: () => void;
  /** Show the map inline on phones (results) instead of on demand. */
  mapInFlow?: boolean;
  /** On wide screens, a photo hint grows until it meets the right column, or until the photo and this much around it fill the window's height. */
  photoChrome?: string;
}) {
  return (
    <div className="relative flex flex-1 flex-col gap-4 p-4 lg:block lg:min-h-0 lg:overflow-hidden lg:p-0">
      <div className={`${mapOpen ? "fixed inset-0 z-40" : mapInFlow ? "h-72 overflow-hidden border-[3px] border-ink" : "hidden"} lg:absolute lg:inset-0 lg:z-0 lg:block lg:h-auto lg:border-0`}>
        {map}
        {mapOpen && <button onClick={onCloseMap} className="btn btn-plain absolute left-3 top-3 lg:hidden">Back to hints</button>}
      </div>
      <section aria-live="polite" style={{ "--chrome": photoChrome } as React.CSSProperties} className={`space-y-4 lg:absolute lg:bottom-0 lg:left-0 lg:top-0 lg:w-[28.5rem] ${photoChrome ? "lg:has-[img]:w-[max(28.5rem,min(100%-23.25rem,(100dvh-var(--chrome))*1.6+4.6rem))]" : "xl:has-[img]:w-[44rem]"} lg:overflow-y-auto lg:p-5 lg:[scrollbar-width:none] lg:pointer-events-none lg:*:pointer-events-auto`}>{left}</section>
      {right && <section className={`space-y-4 ${mapOpen ? "fixed inset-x-3 bottom-4 z-50 lg:inset-x-auto lg:bottom-auto" : ""} lg:absolute lg:right-5 lg:top-5 lg:z-10 lg:w-[22rem]`}>{right}</section>}
    </div>
  );
}

/** The hint ladder as a subway line. Reached stops can be tapped to reread that hint. */
export function LineStrip({ total, reached, viewing, onView }: { total: number; reached: number; viewing: number; onView: (step: number) => void }) {
  const pct = (n: number) => `${((n - 0.5) / total) * 100}%`;
  return (
    <nav aria-label={`Hint ${reached} of ${total}`} className="relative min-w-0 flex-1 pt-9">
      <span aria-hidden className="absolute top-[3.15rem] h-2 -translate-y-1/2 bg-line" style={{ left: pct(1), right: pct(1) }} />
      <span aria-hidden className="absolute top-[3.15rem] h-2 -translate-y-1/2 bg-ink" style={{ left: pct(1), width: `${((reached - 1) / total) * 100}%` }} />
      <span aria-hidden className="absolute top-0 -translate-x-1/2 transition-[left] duration-500 motion-reduce:transition-none" style={{ left: pct(reached) }}><Train className="h-[34px] w-[60px]" /></span>
      <ol className="relative grid" style={{ gridTemplateColumns: `repeat(${total}, 1fr)` }}>
        {Array.from({ length: total }, (_, i) => i + 1).map((n) => (
          <li key={n} className="flex justify-center">
            <button
              onClick={() => onView(n)}
              disabled={n > reached}
              aria-label={n > reached ? `Hint ${n}, not reached` : `Show hint ${n}`}
              aria-current={n === viewing ? "step" : undefined}
              className={`h-7 w-7 border-[3px] font-display text-base font-bold leading-none ${n > reached ? "border-[#9fb0cc] bg-white text-muted" : n === viewing ? "border-ink bg-taxi" : "border-ink bg-white"}`}
            >
              {n}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Fits one screen on desktop, with the footer just below the fold. */
export function GameShell({ hud, children }: { hud: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col lg:h-[max(38rem,calc(100dvh-4.4rem))] lg:flex-none">
      <Hud>{hud}</Hud>
      {children}
    </div>
  );
}

/** The bar under the header that carries progress, scores and timers. */
function Hud({ children }: { children: React.ReactNode }) {
  return <div className="border-b-[3px] border-ink bg-paper px-4 py-2 lg:px-5">{children}</div>;
}

/** One guess with a WALK or DON'T WALK signal. */
export function GuessRow({ correct, name, aside, children }: { correct: boolean; name: string; aside?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 border-b-2 border-line px-3 py-2.5 last:border-0">
      <Signal go={correct} />
      <div className="min-w-0 flex-1">
        <div className="font-bold leading-tight">{name}</div>
        <div className="text-sm leading-snug text-muted">{children}</div>
      </div>
      {aside}
      <span className="sr-only">{correct ? "Correct" : "Wrong"}</span>
    </li>
  );
}

export function GuessLog({ guesses }: { guesses: GuessFeedback[] }) {
  return (
    <ol className="panel overflow-hidden">
      {guesses.map((g) => (
        <GuessRow key={g.complexId} correct={g.correct} name={g.name} aside={!g.correct && <Direction bearing={g.bearingDeg} compass={g.compass} km={g.distanceKm} />}>
          {g.correct ? "That's the one!" : (
            <>
              {g.stopsAway ?? "?"} {g.stopsAway === 1 ? "stop" : "stops"} away
              <GuessMatches match={g.match} />
            </>
          )}
        </GuessRow>
      ))}
    </ol>
  );
}

