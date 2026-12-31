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
