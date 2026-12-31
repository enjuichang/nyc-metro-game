/** Small drawn pieces used across the game. All share the street scene's ink outline. */
const INK = "#16294d";
type P = { className?: string };

export function Pigeon({ className }: P) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
        <path d="M18 98C18 66 34 58 36 40C38 18 52 9 64 10C80 12 86 28 80 44C76 60 90 70 88 98z" fill="#93A5C0" />
        <path d="M36 52Q56 66 79 50Q80 62 84 70Q58 84 30 66z" fill="#3FB68B" stroke="none" />
        <path d="M80 30L98 38L80 42z" fill="#FFC629" />
        <circle cx="64" cy="31" r="8" fill="#F5753B" />
      </g>
      <circle cx="65" cy="31" r="3" fill={INK} />
    </svg>
  );
}

export function Rat({ className }: P) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
        <circle cx="66" cy="28" r="17" fill="#F7A8A0" />
        <path d="M88 98C90 64 86 34 62 30C40 28 24 44 10 58C6 64 12 70 20 70C32 72 34 82 32 98z" fill="#B08D74" />
        <circle cx="74" cy="36" r="15" fill="#F7A8A0" />
        <circle cx="11" cy="60" r="6" fill="#E8604A" />
        <path d="M24 64L6 74M27 68L14 82" strokeWidth="3" fill="none" />
      </g>
      <circle cx="42" cy="50" r="5" fill={INK} />
    </svg>
  );
}

/** A crosstown pedestrian signal: white walker while there's time, blinking orange hand when there isn't. */
export function Signal({ go, seconds, className = "" }: { go: boolean; seconds?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-lg border-[3px] border-ink bg-[#10161f] px-2 py-1 ${className}`} aria-hidden={seconds == null} aria-label={seconds == null ? undefined : `${seconds} seconds left`}>
      {go ? <Walker className="h-[1.3em] w-[1em]" /> : <Hand className={`h-[1.3em] w-[1em] ${seconds != null && seconds <= 5 ? "blink" : ""}`} />}
      {seconds != null && <span className={`min-w-[1.25em] text-center font-display ${go ? "text-white" : "text-[#ff8a1f]"}`}>{seconds}</span>}
    </span>
  );
}

function Walker({ className }: P) {
  return (
    <svg viewBox="0 0 30 40" className={className} aria-hidden>
      <circle cx="17" cy="5" r="4" fill="#fff" />
      <path d="M16 12L13 23L5 36M14 23L22 28L25 37M16 13L6 18L4 24M17 14L22 20L28 21" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Hand({ className }: P) {
  return (
    <svg viewBox="0 0 30 40" className={className} aria-hidden>
      <path d="M8 22V9M13 20V4M18 20V5M23 22V10M8 24L3 18" fill="none" stroke="#ff8a1f" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M6 20H25V28Q25 38 16 38Q9 38 6 30z" fill="#ff8a1f" />
    </svg>
  );
}

/** Subway entrance lamp. */
export function Globe({ color, className }: P & { color: string }) {
  return (
    <svg viewBox="0 0 40 60" className={className} aria-hidden>
      <path d="M20 34V60" stroke={INK} strokeWidth="9" />
      <path d="M11 34H29V41H11z" fill={INK} />
      <circle cx="20" cy="19" r="16" fill={color} stroke={INK} strokeWidth="4" />
      <path d="M11 17Q13 10 20 9" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

export function Train({ className }: P) {
  return (
    <svg viewBox="0 0 44 26" className={className} aria-hidden>
      <path d="M2 4Q2 2 4 2H36Q41 2 42 10V20H2z" fill="#E4ECF4" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M2 14H42V18H2z" fill="#1C62C4" />
      <path d="M7 6h6v6H7zM17 6h6v6h-6zM27 6h6v6h-6z" fill={INK} />
      <circle cx="11" cy="22" r="3.4" fill={INK} /><circle cx="33" cy="22" r="3.4" fill={INK} />
    </svg>
  );
}

/** An old brass subway token. One per guess you have left. */
export function Token({ spent, className }: P & { spent?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <circle cx="16" cy="16" r="13.5" fill={spent ? "#fff" : "#F2B632"} stroke={spent ? "#9fb0cc" : INK} strokeWidth="3" strokeDasharray={spent ? "4 4" : undefined} />
      {!spent && <><circle cx="16" cy="16" r="8.5" fill="none" stroke="#B97A0B" strokeWidth="2" /><path d="M16 10.5L21.5 16L16 21.5L10.5 16z" fill={INK} /></>}
    </svg>
  );
}

/** Points on offer, shown like the fare on a cab's meter. */
export function Meter({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex items-center gap-2.5 text-right">
      <span className="max-w-24 text-sm leading-tight text-muted max-sm:sr-only">{label}</span>
      <span key={value} className="meter min-w-[4.6em] rounded-lg border-[3px] border-ink bg-[#10161f] px-2.5 pb-0.5 pt-1.5 text-center font-display text-2xl leading-none text-[#ffb52e]">{value}<span aria-hidden className="ml-1 text-sm sm:hidden">pts</span></span>
    </div>
  );
}

/** Which way to go, and how far. */
export function Direction({ bearing, compass, km }: { bearing: number; compass: string; km: number }) {
  return (
    <span className="flex shrink-0 flex-col items-center gap-0.5" title={`The station is ${km.toFixed(1)} km ${compass} of here`}>
      <svg viewBox="0 0 32 32" className="h-8 w-8" role="img" aria-label={compass}>
        <circle cx="16" cy="16" r="13.5" fill="#FFC629" stroke={INK} strokeWidth="3" />
        <path d="M16 7L22 17H18V25H14V17H10z" fill={INK} transform={`rotate(${bearing} 16 16)`} />
      </svg>
      <span className="text-xs font-bold">{km.toFixed(1)} km</span>
    </span>
  );
}

const TAPE = ["#FFC629", "#D93A22", "#0B7A4B", "#1C62C4", "#FFFFFF", "#C63A86"];

/** A ticker-tape parade for a win. Falls once, then it's gone. */
export function TickerTape() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      {Array.from({ length: 70 }, (_, i) => (
        <span
          key={i}
          className="tape"
          style={{ left: `${(i * 37) % 100}%`, width: 6 + (i % 3) * 3, height: 16 + (i % 5) * 7, background: TAPE[i % TAPE.length], animationDelay: `${((i * 53) % 100) / 80}s`, animationDuration: `${2.4 + ((i * 29) % 10) / 6}s`, "--spin": `${(i % 2 ? 1 : -1) * (360 + (i % 4) * 180)}deg`, "--sway": `${((i % 7) - 3) * 18}px` } as React.CSSProperties}
        />
      ))}
    </div>
  );
}
