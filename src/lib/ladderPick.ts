import type { HintCategory } from "./types";

export const LADDER_STEPS = 8;

export type Candidate<T> = { id: string; category: HintCategory; tier: number; pinned?: boolean; value: T };

/** Small deterministic hash so the same station always gets the same ladder. */
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Choose the ladder from every hint that has data (doc 02 §6):
 * - giveaways always fill the last steps;
 * - pinned hints (the Google images) always get a step;
 * - the other steps take one hint per category first, so a ladder covers as many kinds of clue as it can,
 *   then fill any free steps with the hardest hints left from the categories used least;
 * - inside a category, any hint within one tier of the hardest one can be chosen, picked by a hash of
 *   the station id, so different stations show different hint types;
 * - the result is ordered hardest → easiest, and never shows two hints of one category back to back
 *   when another order is possible.
 */
export function pickLadder<T>(cands: Candidate<T>[], seed: string, steps = LADDER_STEPS): Candidate<T>[] {
  const give = cands.filter((c) => c.category === "giveaway").sort((a, b) => a.tier - b.tier);
  const rest = cands.filter((c) => c.category !== "giveaway");
  const pinned = rest.filter((c) => c.pinned);
  const slots = Math.max(0, steps - give.length - pinned.length);
  const rank = (c: Candidate<T>) => hash(`${seed}:${c.id}`);

  const byCat = new Map<HintCategory, Candidate<T>[]>();
  for (const c of rest) {
    if (pinned.some((p) => p.category === c.category)) continue;
    if (!byCat.has(c.category)) byCat.set(c.category, []);
    byCat.get(c.category)!.push(c);
  }
  const chosen: Candidate<T>[] = [];
  for (const list of byCat.values()) {
    const best = Math.min(...list.map((c) => c.tier));
    const pool = list.filter((c) => c.tier <= best + 1).sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id));
    chosen.push(pool[0]);
  }
  // more categories than slots: the station's hash decides which sit out, so no kind of clue always loses
  chosen.sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id));
  chosen.splice(slots);
  chosen.push(...pinned);
  // fewer categories than slots: fill with the hardest hints left, from the categories used least so far
  const left = rest.filter((c) => !chosen.includes(c));
  const used = (cat: HintCategory) => chosen.filter((c) => c.category === cat).length;
  while (chosen.length < slots + pinned.length && left.length) {
    left.sort((a, b) => used(a.category) - used(b.category) || a.tier - b.tier || rank(a) - rank(b));
    chosen.push(left.shift()!);
  }

  const ordered = spreadCategories(chosen.sort((a, b) => a.tier - b.tier || a.id.localeCompare(b.id)));
  return [...ordered, ...give].slice(0, steps);
}

/** Keep the hard → easy order but pull a later hint forward when two of the same category would touch. */
function spreadCategories<T>(xs: Candidate<T>[]): Candidate<T>[] {
  const out: Candidate<T>[] = [];
  const pending = [...xs];
  while (pending.length) {
    const prev = out[out.length - 1];
    const i = pending.findIndex((c) => !prev || c.category !== prev.category);
    out.push(pending.splice(i === -1 ? 0 : i, 1)[0]);
  }
  return out;
}
