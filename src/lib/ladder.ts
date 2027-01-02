import "server-only";
import { PROVIDERS, type HintContext } from "./hints/providers";
import { pickLadder } from "./ladderPick";
import type { HintPayload } from "./types";

export { LADDER_STEPS } from "./ladderPick";

/**
 * Build the hint ladder for a station (doc 02 §6): every provider with data, then pickLadder chooses one per step.
 * `exclude` is only allowed for practice puzzles (doc 05 §6); giveaways can never be excluded.
 */
export function buildLadder(ctx: HintContext, exclude: string[] = []): HintPayload[] {
  const built = new Map(
    PROVIDERS.filter((p) => p.category === "giveaway" || !exclude.includes(p.id)).flatMap((p) => {
      const hint = p.build(ctx);
      return hint ? [[p.id, hint] as const] : [];
    }),
  );
  return pickLadder(built.keys(), ctx.complex.id).map(({ id, spare }) => {
    const hint = built.get(id)!;
    return hint.render.kind === "google_image" && spare ? { ...hint, backup: built.get(spare)! } : hint;
  });
}
