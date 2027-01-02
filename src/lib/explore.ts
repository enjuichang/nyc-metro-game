/** The measures on the Explore map, and the filters over them. Client-safe: the values come from explore.server.ts. */

export type Unit = "percent" | "money" | "count";

export type Metric = {
  id: string;
  group: string;
  /** Full name, for menus, filters and the legend */
  label: string;
  unit: Unit;
  /** Lower edges of the 2nd to 5th color. Fixed, so a color means the same thing for every group of people. */
  breaks: readonly [number, number, number, number];
  /** Slider range and step. Above the top, the slider stays at its end and the number box still works. */
  max: number;
  step: number;
  about: string;
  source: "acs" | "vote" | "ridership";
  table?: string;
};

const RACE = { group: "Race and ethnicity", unit: "percent", breaks: [10, 25, 50, 75], max: 100, step: 1, source: "acs", table: "B03002" } as const;
const RACE_ABOUT = "As residents described themselves to the Census Bureau. Everyone who is Hispanic or Latino is counted there, whatever their race, and not again in the other groups.";
const VOTE = { group: "Getting around and voting", unit: "percent", breaks: [20, 40, 60, 80], max: 100, step: 1, source: "vote", about: "Share of the votes cast for president in November 2024." } as const;

export const METRICS: Metric[] = [
  { id: "income", group: "Income", label: "Median household income", unit: "money", breaks: [50_000, 75_000, 100_000, 150_000], max: 250_000, step: 5_000, source: "acs", table: "B19013", about: "An average of the median incomes of the census tracts nearby, weighted by population, so it is an estimate and not an exact median." },
  { id: "hispanic", label: "Hispanic or Latino", ...RACE, about: RACE_ABOUT },
  { id: "white", label: "White", ...RACE, about: RACE_ABOUT },
  { id: "black", label: "Black", ...RACE, about: RACE_ABOUT },
  { id: "asian", label: "Asian", ...RACE, about: RACE_ABOUT },
  { id: "other", label: "Another race, or several", ...RACE, about: RACE_ABOUT },
  { id: "foreign_share", group: "Newcomers", label: "Born outside the U.S., share", unit: "percent", breaks: [20, 30, 40, 50], max: 100, step: 1, source: "acs", table: "B05002", about: "Everyone born in another country, whether they arrived last year or decades ago." },
  { id: "foreign_count", group: "Newcomers", label: "Born outside the U.S., people", unit: "count", breaks: [2_000, 3_000, 4_000, 6_000], max: 15_000, step: 500, source: "acs", table: "B05002", about: "About how many residents near the station were born in another country, whether they arrived last year or decades ago. Crowded neighborhoods have more people of every kind." },
  { id: "since_2010_share", group: "Newcomers", label: "Came to the U.S. since 2010, share", unit: "percent", breaks: [5, 10, 15, 20], max: 40, step: 1, source: "acs", table: "B05005", about: "Share of residents who were born in another country and came to the U.S. in 2010 or later." },
  { id: "since_2010", group: "Newcomers", label: "Came to the U.S. since 2010, people", unit: "count", breaks: [500, 1_000, 1_500, 2_500], max: 6_000, step: 100, source: "acs", table: "B05005", about: "About how many residents were born in another country and came to the U.S. in 2010 or later." },
  { id: "past_year_share", group: "Newcomers", label: "New to the state in the past year, share", unit: "percent", breaks: [2, 4, 6, 10], max: 25, step: 1, source: "acs", table: "B07003", about: "Share of residents who lived in another state or another country a year before they were asked. Moves within New York State don't count. Areas with college dorms stand out." },
  { id: "past_year", group: "Newcomers", label: "New to the state in the past year, people", unit: "count", breaks: [100, 250, 500, 1_000], max: 5_000, step: 50, source: "acs", table: "B07003", about: "About how many residents lived in another state or another country a year before they were asked. Moves within New York State don't count. Small numbers are rough estimates." },
  { id: "transit", group: "Getting around and voting", label: "Takes transit to work", unit: "percent", breaks: [30, 40, 50, 60], max: 100, step: 1, source: "acs", table: "B08301", about: "Share of workers who live nearby. People who work from home count as workers." },
  { id: "riders", group: "Getting around and voting", label: "Riders on a weekday", unit: "count", breaks: [2_500, 5_000, 10_000, 25_000], max: 100_000, step: 500, source: "ridership", about: "Average number of people entering the station on a weekday." },
  { id: "harris", label: "Voted for Harris, 2024", ...VOTE },
  { id: "trump", label: "Voted for Trump, 2024", ...VOTE },
];

/** Light to dark. Each swatch and dot also has a navy outline, because the lightest step is close to the land's color. */
export const SHADES = ["#f3c6e4", "#dc8fc4", "#b95a9f", "#873477", "#4a1450"];
export const NO_DATA = "#ffffff";

export const metricById = (id: string) => METRICS.find((m) => m.id === id)!;
export const METRIC_GROUPS = [...new Set(METRICS.map((m) => m.group))].map((group) => ({ group, metrics: METRICS.filter((m) => m.group === group) }));

/** One station's values, by metric id. Null when too few people live (or voted) nearby. */
export type StationStats = { neighborhood: string | null; values: Record<string, number | null> };
export type ExploreData = { stations: Record<string, StationStats>; city: Record<string, number>; sources: Record<Metric["source"], string> };

export type Filter = { metric: string; op: "min" | "max"; /** NaN while the box is empty, which filters nothing */ value: number };

/** A station with no figure for a filtered measure can't be said to meet it, so it is left out. */
export function meets(s: StationStats | undefined, filters: Filter[]) {
  return filters.every(({ metric, op, value }) => {
    if (Number.isNaN(value)) return true;
    const v = s?.values[metric];
    return v != null && (op === "min" ? v >= value : v <= value);
  });
}

/** The same figures for every square of land, about 200 m across, each for the 400 m around it (pipeline/build_stat_grid.py). */
export type StatGrid = {
  bounds: [west: number, south: number, east: number, north: number];
  cols: number;
  rows: number;
  /** Squares with a figure, numbered left to right from the top. `borough` and `values` follow this order. */
  cells: number[];
  boroughs: string[];
  borough: number[];
  values: Record<string, (number | null)[]>;
};

/** Each square's color step on one measure, or null where it has no figure or misses the filters. */
export function gridBins(g: StatGrid, metric: Metric, filters: Filter[], borough: string) {
  const v = g.values[metric.id];
  if (!v) return null;
  const rules = filters.filter((f) => g.values[f.metric]);
  return g.cells.map((_, i) => (v[i] == null || (borough && g.boroughs[g.borough[i]] !== borough) || !meets({ neighborhood: null, values: Object.fromEntries(rules.map((f) => [f.metric, g.values[f.metric][i]])) }, rules) ? null : binOf(metric, v[i])));
}

const mercator = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
/** The position in `cells` of the square at a point, or -1. */
export function cellAt(g: StatGrid, lon: number, lat: number) {
  const [w, s, e, n] = g.bounds;
  const col = Math.floor(((lon - w) / (e - w)) * g.cols), row = Math.floor(((mercator(n) - mercator(lat)) / (mercator(n) - mercator(s))) * g.rows);
  return col < 0 || row < 0 || col >= g.cols || row >= g.rows ? -1 : g.cells.indexOf(row * g.cols + col);
}

export const binOf = (m: Metric, v: number) => m.breaks.filter((b) => v >= b).length;

export function show(unit: Unit, v: number) {
  const n = v.toLocaleString("en-US");
  return unit === "percent" ? `${n}%` : unit === "money" ? `$${n}` : n;
}

/** "Under 20%", "20% to 30%", ..., "50% or more" */
export function binLabels({ unit, breaks }: Metric) {
  const s = (v: number) => show(unit, v);
  return [`Under ${s(breaks[0])}`, ...breaks.slice(1).map((b, i) => `${s(breaks[i])} to ${s(b)}`), `${s(breaks[3])} or more`];
}
