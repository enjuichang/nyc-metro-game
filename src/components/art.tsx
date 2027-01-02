import { knownFor } from "@/lib/known";

/** Pixel sprites used across the game. Drawn by pipeline/build_art.py, one image pixel per art pixel. */
type P = { className?: string };

/** One sprite. `frames` are laid out side by side in the image; two-frame sprites bob by themselves. */
export function Sprite({ name, frames = 1, frame = 0, className = "" }: P & { name: string; frames?: number; frame?: number }) {
  return (
    <span
      aria-hidden
      className={`sprite ${frames === 2 ? "sprite-idle" : ""} ${className}`}
      style={{ backgroundImage: `url(/art/${name}.png)`, backgroundSize: `${frames * 100}% 100%`, backgroundPositionX: frames > 1 ? `${(frame / (frames - 1)) * 100}%` : undefined }}
    />
  );
}

export const Pigeon = ({ className }: P) => <Sprite name="pigeon" frames={2} className={className} />;
export const Rat = ({ className }: P) => <Sprite name="rat" frames={2} className={className} />;
export const Train = ({ className }: P) => <Sprite name="train" className={className} />;
/** Subway entrance lamp. */
export const Globe = ({ color, className }: P & { color: "green" | "red" }) => <Sprite name={`globe-${color}`} className={className} />;
/** An old brass subway token. One per guess you have left. */
export const Token = ({ spent, className = "" }: P & { spent?: boolean }) => <Sprite name="token" className={`${className} ${spent ? "opacity-30 grayscale" : ""}`} />;

/** The little moving picture of what a station is known for. `scale` is a whole number, so the pixels stay square. */
export function StationIcon({ region = "nyc", id, scale = 1, className = "" }: P & { region?: string; id: string; scale?: number }) {
  const known = knownFor(region, id);
  if (!known) return null;
  return <span aria-hidden className={`sprite sprite-known shrink-0 ${className}`} style={{ width: 34 * scale, height: 34 * scale, backgroundImage: `url(/art/known/${known.icon}.png)` }} />;
}

/** The icon with its line of text. Only for stations already guessed or revealed. */
export function KnownFor({ region = "nyc", id, className = "" }: P & { region?: string; id: string }) {
  const known = knownFor(region, id);
  if (!known) return null;
  return (
    <div className={`flex items-center gap-3 border-[3px] border-ink bg-white px-2.5 py-1.5 ${className}`}>
      <StationIcon region={region} id={id} scale={2} />
      <p className="leading-tight"><span className="block text-sm text-muted">Known for</span><span className="font-bold">{known.text}</span></p>
    </div>
  );
}

/** A crosstown pedestrian signal: white walker while there's time, blinking orange hand when there isn't. */
export function Signal({ go, seconds, className = "" }: { go: boolean; seconds?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 border-[3px] border-ink bg-[#14182f] px-2 py-1 ${className}`} role={seconds == null ? undefined : "timer"} aria-hidden={seconds == null} aria-label={seconds == null ? undefined : `${seconds} seconds left`}>
      <Sprite name={go ? "walk" : "hand"} className={`h-[1.375rem] w-[1.125rem] ${!go && seconds != null && seconds <= 5 ? "blink" : ""}`} />
      {seconds != null && <span className={`min-w-[1.25em] text-center font-display ${go ? "text-white" : "text-[#ff8a1f]"}`}>{seconds}</span>}
    </span>
  );
}

/** Points on offer, shown like the fare on a cab's meter. */
export function Meter({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex items-center gap-2.5 text-right">
      <span className="max-w-24 text-sm leading-tight text-muted max-sm:sr-only">{label}</span>
      <span key={value} className="meter min-w-[4.6em] border-[3px] border-ink bg-[#14182f] px-2.5 py-1 text-center font-display text-2xl leading-none text-[#ffb52e]">{value}<span aria-hidden className="ml-1 text-sm sm:hidden">pts</span></span>
    </div>
  );
}

/** Which way to go. The distance joins it once the round is over. */
export function Direction({ bearing, compass, km }: { bearing: number; compass: string; km?: number }) {
  return (
    <span className="flex shrink-0 flex-col items-center gap-0.5" title={`The station is ${km == null ? "" : `${km.toFixed(1)} km `}${compass} of here`}>
      <Sprite name="compass" frames={16} frame={Math.round((((bearing % 360) + 360) % 360) / 22.5) % 16} className="h-[38px] w-[38px]" />
      <span className="sr-only">{compass}</span>
      {km != null && <span className="text-sm font-bold">{km.toFixed(1)} km</span>}
    </span>
  );
}

const TAPE = ["#ffcb2e", "#e5432d", "#1f9d57", "#2f6fdc", "#ffffff", "#e0559a"];

/** A ticker-tape parade for a win. Falls once, then it's gone. */
export function TickerTape() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      {Array.from({ length: 70 }, (_, i) => (
        <span
          key={i}
          className="tape"
          style={{ left: `${(i * 37) % 100}%`, width: 9, height: 9 + (i % 3) * 6, background: TAPE[i % TAPE.length], animationDelay: `${((i * 53) % 100) / 80}s`, animationDuration: `${2.4 + ((i * 29) % 10) / 6}s`, "--sway": `${((i % 7) - 3) * 18}px` } as React.CSSProperties}
        />
      ))}
    </div>
  );
}
