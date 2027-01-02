/**
 * The round, step by step (doc 02 §6). Each step names the hints that can fill it. Photos alternate with facts, and
 * the facts go from who lives and votes here, to what the place is like, to landmarks by name. Every step also cuts
 * the map in half (cut.ts), so a hint only has to tell apart the stations still on the map.
 */
const DATA = ["census.race_ethnicity", "census.income", "census.foreign_born", "census.commute_mode", "election.pres_2024", "ridership.hourly_curve"];
const PLACE = ["places.around", "places.skyline", "ridership.rhythm"];
const TRANSIT = ["service.hourly_curve", "service.busyness_rank", "service.headways", "ridership.rank"];
const STRUCTURE = ["service.late_night", "structure.complex"];

/** `or` fills the step when the first list has nothing, as for the stations without a street photo. */
export const STEPS: { pick: string[]; or: string[] }[] = [
  { pick: ["photo.street"], or: TRANSIT },
  { pick: DATA, or: TRANSIT },
  { pick: ["photo.street_2"], or: TRANSIT },
  { pick: PLACE, or: TRANSIT },
  { pick: DATA, or: STRUCTURE },
  { pick: ["places.landmarks"], or: [...STRUCTURE, ...PLACE] },
  { pick: ["give.lines"], or: [] },
  // The view from above gives the most away, so it comes last.
  { pick: ["photo.above"], or: ["give.next_stops"] },
];
export const LADDER_STEPS = STEPS.length;

/** Small deterministic hash so the same station always gets the same ladder. */
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Choose a hint for every step out of the ones that have data. The station's id decides between several, so
 * stations differ. A step with nothing left to show is dropped.
 * `spare` holds what each step would have shown without its first choice, for photos that fail to load.
 */
export function pickLadder(available: Iterable<string>, seed: string): { id: string; spare: string | null }[] {
  const left = new Set(available);
  const take = (ids: string[]) => {
    const id = ids.filter((x) => left.has(x)).sort((a, b) => hash(`${seed}:${a}`) - hash(`${seed}:${b}`) || a.localeCompare(b))[0];
    if (id) left.delete(id);
    return id ?? null;
  };
  // First choices go first, so a stand-in never uses up a hint that a later step is there for.
  const first = STEPS.map((s) => take(s.pick));
  return STEPS.flatMap((s, i) => {
    const spare = take(s.or);
    const id = first[i] ?? spare;
    return id ? [{ id, spare: first[i] ? spare : null }] : [];
  });
}
