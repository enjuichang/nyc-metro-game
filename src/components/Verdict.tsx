"use client";
import type { GuessMatch } from "@/lib/types";
import { Direction, KnownFor, Signal, StationIcon, Token } from "./art";
import { GuessMatches } from "./GuessMatches";

/**
 * How a guess went, held on screen for a moment before the game moves on. It takes the guess box's place on wide
 * screens, and sits at the bottom of the screen on phones, clear of the map. The same facts stay in the guess log.
 */
export function Verdict({ id, name, quick, correct, title, detail, match, bearing, compass, tokens, onSkip }: {
  id: string;
  name: string;
  /** Too short to read much, as in duels: the icon goes without its text. */
  quick?: boolean;
  correct: boolean;
  title: string;
  detail?: string;
  match?: GuessMatch;
  bearing?: number;
  compass?: string;
  /** Guesses in a round, and how many are left after this one. */
  tokens?: { total: number; left: number };
  onSkip?: () => void;
}) {
  return (
    <div role="status" className={`panel verdict z-50 p-3 max-lg:!fixed max-lg:inset-x-4 max-lg:bottom-5 ${correct ? "!bg-[#bfe9c9]" : ""}`}>
      <div className="flex items-center gap-3">
        <Signal go={correct} />
        <div className="min-w-0 flex-1">
          <p className="font-bold leading-tight">{title}</p>
          <h2 className="verdict-name text-2xl leading-tight">{name}</h2>
        </div>
        {!correct && bearing != null && compass && <Direction bearing={bearing} compass={compass} />}
        {quick && <StationIcon id={id} scale={2} className="known-in" />}
      </div>
      {!quick && <div className="verdict-known mt-2.5"><KnownFor id={id} /></div>}
      {detail && <p className="mt-2 font-bold">{detail}</p>}
      {!correct && match && <div className="verdict-facts"><GuessMatches match={match} /></div>}
      {(tokens || onSkip) && (
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="flex gap-1.5">
            {tokens && Array.from({ length: tokens.total }, (_, i) => (
              <Token key={i} spent={i >= tokens.left} className={`h-8 w-8 ${!correct && i === tokens.left ? "token-spend" : ""}`} />
            ))}
          </span>
          {onSkip && <button onClick={onSkip} className="btn btn-plain !text-base">Keep going</button>}
        </div>
      )}
    </div>
  );
}
