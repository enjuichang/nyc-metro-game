import "server-only";
import { PROVIDERS, type HintContext } from "./hints/providers";
import type { HintPayload } from "./types";

export const LADDER_STEPS = 8;

/**
 * Build the hint ladder for a station (doc 02 §6): every provider with data, sorted hardest → easiest.
 * `exclude` is only allowed for practice puzzles (doc 05 §6); the giveaway tier can never be excluded.
 */
export function buildLadder(ctx: HintContext, exclude: string[] = []): HintPayload[] {
  const usable = PROVIDERS.filter((p) => p.category === "giveaway" || !exclude.includes(p.id))
    .sort((a, b) => a.baseTier - b.baseTier)
    .map((p) => p.build(ctx))
    .filter((h): h is HintPayload => h != null);
  return usable.slice(0, LADDER_STEPS);
}
