/**
 * One guess, step by step: the pin lands, its station's icon pops up and the verdict shows, the old hint leaves, the map is cut and the camera
 * moves in, and the next hint arrives. All times are in milliseconds. The CSS for each step is in globals.css.
 */
export const BEAT = {
  /** How long a verdict stays up. The player can skip it in the daily. */
  miss: 2400,
  hit: 2000,
  /** Duels run on the server's clock, so the verdict is short there. */
  duel: 1500,
  leave: 200,
  /** The edge of the map closing in, then the camera following. */
  cut: 500,
  camera: 900,
  /** When the next hint arrives, counted from the start of the cut. */
  hint: 750,
  /** When the result arrives, counted from the camera leaving for the answer. */
  result: 900,
} as const;

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** On phones the next hint and the map are at the top of the page, above the guess box. */
export function showTop() {
  if (window.matchMedia("(max-width: 1023px)").matches) window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" });
}

/** For `.drop-in`: wait this long before coming in. */
export const after = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;
