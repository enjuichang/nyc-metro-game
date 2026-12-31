import "server-only";
import { PROVIDERS, type HintContext } from "./hints/providers";
import { pickLadder } from "./ladderPick";
import type { HintPayload } from "./types";

export { LADDER_STEPS } from "./ladderPick";

/**
 * Build the hint ladder for a station (doc 02 §6): every provider with data, then pickLadder chooses
 * 8 of them, hardest first, giveaways last.
 * `exclude` is only allowed for practice puzzles (doc 05 §6); the giveaway tier can never be excluded.
 */
export function buildLadder(ctx: HintContext, exclude: string[] = []): HintPayload[] {
  const built = PROVIDERS.filter((p) => p.category === "giveaway" || !exclude.includes(p.id))
    .map((p) => ({ tier: p.baseTier, pinned: p.pinned, hint: p.build(ctx) }))
    .filter((c): c is { tier: number; pinned: boolean | undefined; hint: HintPayload } => c.hint != null)
    .map((c) => ({ id: c.hint.typeId, category: c.hint.category, tier: c.tier, pinned: c.pinned, value: c.hint }));
  return pickLadder(built, ctx.complex.id).map((c) => c.value);
}
