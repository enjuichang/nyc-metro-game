import "server-only";
import { getEnrichMeta, shareBelow, type ComplexFeatures, type PlaceCount } from "../region.server";
import { getComplexes, getRoutes } from "../region";
import { aerialToken, IMAGE_SIZE } from "../imagery";
import { streetPhotos } from "../photos";
import type { ComplexSummary, HintCategory, HintPayload } from "../types";

export type HintContext = {
  region: string;
  complex: ComplexSummary;
  features: ComplexFeatures;
  totalComplexes: number;
};

/** A HintProvider builds one hint type for one station, or returns null when the data is missing (doc 07 §6). */
export type HintProvider = {
  id: string;
  category: HintCategory;
  build: (ctx: HintContext) => HintPayload | null;
};

const GTFS = "MTA GTFS static schedule (weekday service)";
const OSM = "© OpenStreetMap contributors, by way of OpenFreeMap";
const hourLabel = (h: number) => (h === 0 ? "12a" : h < 12 ? `${h}a` : h === 12 ? "12p" : `${h - 12}p`);
const fmtHeadway = (m: number | null) => (m == null ? "no trains" : m >= 10 ? `every ${Math.round(m)} min` : `every ${m.toFixed(1).replace(/\.0$/, "")} min`);
const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};
const pct = (x: number) => `${Math.round(x * 100)}%`;
const money = (x: number) => `$${(Math.round(x / 1000) * 1000).toLocaleString("en-US")}`;
const millions = (x: number) => (x >= 1e6 ? `${(x / 1e6).toFixed(1).replace(/\.0$/, "")} million` : `${(Math.round(x / 1000) * 1000).toLocaleString("en-US")}`);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthYear = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
const acsSource = (region: string, table: string) =>
  `U.S. Census Bureau, ${getEnrichMeta(region)?.acs ?? "ACS 5-year"} estimates (table ${table}), census tracts within 400 m`;
const ridershipSource = (region: string) => {
  const w = getEnrichMeta(region)?.ridership_window;
  if (!w) return "MTA Subway Hourly Ridership, data.ny.gov";
  // the window end is exclusive, so the last day counted is the day before
  const last = new Date(Date.parse(w.end) - 86400000).toISOString().slice(0, 10);
  return `MTA Subway Hourly Ridership, data.ny.gov (${monthYear(w.start)} to ${monthYear(last)})`;
};
const routeLabel = (region: string, id: string) => getRoutes(region).find((r) => r.id === id)?.label ?? id;

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const lateRiders = (hours: number[]) => sum(hours.slice(21)) + sum(hours.slice(0, 4));
const clock = (h: number) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
const walk = (m: number) => (m < 120 ? "right outside" : `about a ${Math.max(2, Math.round(m / 80))}-minute walk`);
/** Puts a number in context: where the station falls among all the others. */
const than = (share: number) => (share >= 0.45 && share <= 0.55 ? "about average" : share > 0.5 ? `more than ${pct(Math.min(share, 0.99))} of stations` : `fewer than ${pct(Math.min(1 - share, 0.99))} of stations`);
const TRACKS = { elevated: "above the street", open: "in the open, near street level", underground: "under the street" };
const PLACE_LABELS: Record<PlaceCount, string> = {
  restaurants: "Places to eat", cafes: "Cafés", bars: "Bars and clubs", bakeries: "Bakeries", laundries: "Laundries", groceries: "Delis and groceries",
  salons: "Hair and nail salons", clothes: "Clothes shops", hotels: "Hotels", galleries: "Art galleries", theatres: "Theaters", worship: "Houses of worship",
  playgrounds: "Playgrounds", basketball: "Basketball courts",
};

const streetPhoto = (id: string, n: number, title: string, explain: string): HintProvider => ({
  id,
  category: "visual",
  build: ({ region, complex }) => {
    const p = streetPhotos(region, complex.id)[n];
    if (!p) return null;
    const { by, source, year, license, licenseUrl } = p;
    return {
      typeId: id,
      category: "visual",
      title,
      render: { kind: "photo", src: `/photos/${p.file}.webp`, alt: "Photo of a street near the station", width: 1600, height: 1000, cropped: true, closeUps: false, credit: { by, source, year, license, licenseUrl } },
      source: p.source,
      explain,
    };
  },
});

export const PROVIDERS: HintProvider[] = [
  {
    id: "census.race_ethnicity",
    category: "demographic",
    build: ({ region, features }) => {
      const c = features.census;
      if (!c) return null;
      const items = [
        { label: "Hispanic or Latino", v: c.race.hispanic },
        { label: "White", v: c.race.white },
        { label: "Black", v: c.race.black },
        { label: "Asian", v: c.race.asian },
        { label: "Another race or 2+", v: c.race.other },
      ];
      return {
        typeId: "census.race_ethnicity",
        category: "demographic",
        title: "Who lives within a 5-minute walk",
        render: { kind: "bars", items: items.map((i) => ({ label: i.label, value: i.v, display: pct(i.v) })) },
        source: acsSource(region, "B03002"),
        explain:
          "Residents of the census tracts around the station, as they described themselves to the Census Bureau. White, Black and Asian count only people who are not Hispanic or Latino. Each tract counts in proportion to how much of it lies within 400 m.",
      };
    },
  },
  {
    id: "census.income",
    category: "socioeconomic",
    build: ({ region, features }) => {
      const m = features.census?.median_income;
      const city = getEnrichMeta(region)?.city.median_income;
      if (!m || !city) return null;
      const ratio = m / city;
      const compare =
        ratio >= 0.9 && ratio <= 1.1 ? "About the same" : ratio > 1 ? `${ratio.toFixed(1)}× the city median` : `${Math.round(ratio * 100)}% of the city median`;
      return {
        typeId: "census.income",
        category: "socioeconomic",
        title: "Household income nearby",
        render: {
          kind: "stat_list",
          items: [
            { label: "Median household income, about", value: money(m) },
            { label: `Compared with the city (${money(city)})`, value: compare },
          ],
        },
        source: acsSource(region, "B19013"),
        explain: "A population-weighted average of the median incomes of the census tracts within 400 m, so it is an estimate, not an exact median.",
      };
    },
  },
  {
    id: "census.foreign_born",
    category: "demographic",
    build: ({ region, features }) => {
      const f = features.census?.foreign_born;
      const city = getEnrichMeta(region)?.city.foreign_born;
      if (f == null || city == null) return null;
      return {
        typeId: "census.foreign_born",
        category: "demographic",
        title: "Residents born outside the U.S.",
        render: {
          kind: "bars",
          items: [
            { label: "Near here", value: f, display: pct(f) },
            { label: "Whole city", value: city, display: pct(city) },
          ],
        },
        source: acsSource(region, "B05002"),
        explain: "The share of residents near the station who were born outside the United States, next to the citywide share.",
      };
    },
  },
  {
    id: "census.commute_mode",
    category: "socioeconomic",
    build: ({ region, features }) => {
      const c = features.census?.commute;
      if (!c) return null;
      const items = [
        { label: "Transit", v: c.transit },
        { label: "Car", v: c.car },
        { label: "Walk", v: c.walk },
        { label: "Bike", v: c.bike },
        { label: "From home", v: c.home },
        { label: "Other", v: c.other },
      ];
      return {
        typeId: "census.commute_mode",
        category: "socioeconomic",
        title: "How workers who live nearby get to work",
        render: { kind: "bars", items: items.map((i) => ({ label: i.label, value: i.v, display: pct(i.v) })) },
        source: acsSource(region, "B08301"),
        explain: "Car use rises toward the edges of the city and walking rises in the densest neighborhoods. \"From home\" means people who work from home.",
      };
    },
  },
  {
    id: "election.pres_2024",
    category: "civic",
    build: ({ region, features }) => {
      const e = features.election_2024;
      if (!e) return null;
      const city = getEnrichMeta(region)?.city.harris_2024;
      const other = Math.max(0, 1 - e.harris - e.trump);
      return {
        typeId: "election.pres_2024",
        category: "civic",
        title: "How the blocks around this station voted for president in 2024",
        render: {
          kind: "bars",
          items: [
            { label: "Harris", value: e.harris, display: pct(e.harris) },
            { label: "Trump", value: e.trump, display: pct(e.trump) },
            { label: "Other", value: other, display: pct(other) },
          ],
        },
        source: "NYC Board of Elections, 2024 general election results by election district, districts within 400 m",
        explain: `Vote shares from the election districts around the station${city != null ? `. Citywide, Harris received ${pct(city)} of the vote` : ""}. Election districts are small, so this reflects the blocks right around the station.`,
      };
    },
  },
  {
    id: "service.hourly_curve",
    category: "transit_stats",
    build: ({ features }) => {
      const v = features.hourly_trains;
      if (!v?.some((x) => x > 0)) return null;
      // shift so the day reads 4 AM → 3 AM
      const order = Array.from({ length: 24 }, (_, i) => (i + 4) % 24);
      return {
        typeId: "service.hourly_curve",
        category: "transit_stats",
        title: "Trains stopping here each hour on a weekday",
        render: { kind: "line_chart", series: [{ label: "Trains / hour (both directions)", values: order.map((h) => v[h]) }], xLabels: order.map(hourLabel) },
        source: GTFS,
        explain: "The shape of the curve shows how much rush-hour service a station gets, whether it is a terminal, and whether express trains stop here.",
      };
    },
  },
  {
    id: "service.busyness_rank",
    category: "transit_stats",
    build: ({ features, totalComplexes }) => ({
      typeId: "service.busyness_rank",
      category: "transit_stats",
      title: "How much service this station gets",
      render: {
        kind: "stat_list",
        items: [
          { label: "Scheduled train stops per weekday", value: features.weekday_train_stops.toLocaleString("en-US") },
          { label: "Rank among all stations", value: `${ordinal(features.weekday_train_stops_rank)} of ${totalComplexes}` },
        ],
      },
      source: GTFS,
      explain: "Big transfer hubs see thousands of train stops a day. Single-line stations at the edge of the city see a few hundred.",
    }),
  },
  {
    id: "service.headways",
    category: "transit_stats",
    build: ({ features }) => {
      const h = features.headway_min;
      if (h["8"] == null && h["13"] == null) return null;
      const items = [
        { label: "8 AM", m: h["8"] },
        { label: "1 PM", m: h["13"] },
        { label: "11 PM", m: h["23"] },
      ];
      return {
        typeId: "service.headways",
        category: "transit_stats",
        title: "Average wait for a train, per direction",
        render: { kind: "bars", items: items.map((i) => ({ label: i.label, value: i.m ?? 0, display: fmtHeadway(i.m) })), unit: "min" },
        source: GTFS,
        explain: "Short waits mean several lines share the platform. Long late-night gaps point to a single line on the edge of the network.",
      };
    },
  },
  {
    id: "ridership.hourly_curve",
    category: "transit_stats",
    build: ({ region, features }) => {
      const r = features.ridership;
      if (!r || !r.weekday.some((x) => x > 0)) return null;
      const order = Array.from({ length: 24 }, (_, i) => (i + 4) % 24);
      return {
        typeId: "ridership.hourly_curve",
        category: "transit_stats",
        title: "Riders entering each hour, on an average day",
        render: {
          kind: "line_chart",
          series: [
            { label: "Weekday", values: order.map((h) => r.weekday[h]) },
            { label: "Weekend", values: order.map((h) => r.weekend[h]) },
          ],
          xLabels: order.map(hourLabel),
          yLabel: "Entries per hour",
        },
        source: ridershipSource(region),
        explain: "A sharp morning peak means people live nearby and leave for work. An evening peak or a busy weekend points to jobs, shopping or nightlife.",
      };
    },
  },
  {
    id: "ridership.rank",
    category: "transit_stats",
    build: ({ region, features }) => {
      const r = features.ridership;
      if (!r) return null;
      const avgWeekday = r.weekday.reduce((a, b) => a + b, 0);
      return {
        typeId: "ridership.rank",
        category: "transit_stats",
        title: "How many people enter this station",
        render: {
          kind: "stat_list",
          items: [
            { label: "Entries in a year, about", value: millions(r.annual) },
            { label: "Entries on an average weekday, about", value: (Math.round(avgWeekday / 100) * 100).toLocaleString("en-US") },
            { label: "Rank among stations", value: `${ordinal(r.rank)} of ${r.ranked_of}` },
          ],
        },
        source: ridershipSource(region),
        explain: "Entries count people tapping or swiping in with OMNY or MetroCard. Transfers inside the system are not counted.",
      };
    },
  },
  {
    id: "service.late_night",
    category: "transit_structure",
    build: ({ features }) => {
      const n = features.routes_at_3am.length;
      const term = features.terminal_for.length;
      return {
        typeId: "service.late_night",
        category: "transit_structure",
        title: "After midnight and at the end of the line",
        render: {
          kind: "stat_list",
          items: [
            { label: "Routes stopping here at 3 AM", value: n === 0 ? "None" : String(n) },
            { label: "Routes that start or end here", value: term === 0 ? "None" : String(term) },
          ],
        },
        source: GTFS,
        explain: "Late-night service is thinner than daytime service, and terminals are rare, so these two facts cut the field a lot.",
      };
    },
  },
  {
    id: "structure.complex",
    category: "transit_structure",
    build: ({ complex, features }) => ({
      typeId: "structure.complex",
      category: "transit_structure",
      title: "The station complex",
      render: {
        kind: "stat_list",
        items: [
          { label: "Routes that stop here", value: String(complex.lines.length) },
          { label: "Connected stations in this complex", value: String(features.platform_count) },
          { label: "Stations one stop away", value: String(features.neighbors.length) },
        ],
      },
      source: GTFS,
      explain: "A complex is one answer even if it joins several stations by passageways, like Times Sq–42 St.",
    }),
  },
  {
    id: "ridership.rhythm",
    category: "transit_stats",
    build: ({ region, features }) => {
      const r = features.ridership;
      const day = r ? sum(r.weekday) : 0;
      if (!r || !day) return null;
      const peak = r.weekday.indexOf(Math.max(...r.weekday));
      const weekend = (f: ComplexFeatures) => (f.ridership && sum(f.ridership.weekday) ? sum(f.ridership.weekend) / sum(f.ridership.weekday) : null);
      const late = (f: ComplexFeatures) => (f.ridership && sum(f.ridership.weekday) ? lateRiders(f.ridership.weekday) / sum(f.ridership.weekday) : null);
      return {
        typeId: "ridership.rhythm",
        category: "transit_stats",
        title: "The rhythm of the station",
        render: {
          kind: "stat_list",
          items: [
            { label: "Busiest hour on a weekday", value: `${clock(peak)} to ${clock((peak + 1) % 24)}` },
            { label: `A weekend day, next to a weekday (${than(shareBelow(region, "weekend", weekend, weekend(features)!))})`, value: `${pct(weekend(features)!)} of the riders` },
            { label: `Riders who enter between 9 PM and 4 AM (${than(shareBelow(region, "late", late, late(features)!))})`, value: pct(late(features)!) },
          ],
        },
        source: ridershipSource(region),
        explain: "A morning peak means people live here, and an evening peak means they work here. Lots of weekend and late-night riders point to shopping, sights or nightlife.",
      };
    },
  },
  {
    id: "places.around",
    category: "built_env",
    build: ({ region, features }) => {
      const p = features.places;
      if (!p) return null;
      // The four counts that set this station apart most from the others
      const items = (Object.keys(PLACE_LABELS) as PlaceCount[])
        .map((k) => ({ k, n: p.counts[k], share: shareBelow(region, `places.${k}`, (f) => f.places?.counts[k], p.counts[k]) }))
        .sort((a, b) => Math.abs(b.share - 0.5) - Math.abs(a.share - 0.5) || a.k.localeCompare(b.k))
        .slice(0, 4);
      return {
        typeId: "places.around",
        category: "built_env",
        title: "On the blocks within a 5-minute walk",
        render: { kind: "stat_list", items: items.map((i) => ({ label: `${PLACE_LABELS[i.k]} (${than(i.share)})`, value: String(i.n) })) },
        source: OSM,
        explain: "These four set the station apart most from the others. OpenStreetMap volunteers record the places, so some are missing.",
      };
    },
  },
  {
    id: "places.skyline",
    category: "built_env",
    build: ({ features }) => {
      const p = features.places;
      if (!p || !p.tallest_m || !p.tracks.length) return null;
      const water = p.water_m == null ? "More than 800 m away" : p.water_m < 100 ? "Less than 100 m away" : `About ${Math.round(p.water_m / 100) * 100} m away`;
      return {
        typeId: "places.skyline",
        category: "built_env",
        title: "Up the stairs, or down them",
        render: {
          kind: "stat_list",
          items: [
            { label: "The tracks run", value: p.tracks.map((t) => TRACKS[t]).join(", and ") },
            { label: "Tallest building within a 5-minute walk", value: `About ${Math.round(p.tallest_m / 10) * 10 || 10} m` },
            { label: "Nearest pond, creek, river or bay", value: water },
          ],
        },
        source: OSM,
        explain: "Elevated tracks are common in the Bronx, Queens and Brooklyn and rare in Manhattan. A floor is about 3.5 m.",
      };
    },
  },
  {
    id: "places.landmarks",
    category: "built_env",
    build: ({ features }) => {
      const marks = features.places?.landmarks ?? [];
      if (!marks.length) return null;
      return {
        typeId: "places.landmarks",
        category: "built_env",
        title: marks.length > 1 ? "Landmarks nearby" : "A landmark nearby",
        render: { kind: "stat_list", items: marks.map((l) => ({ label: `${l.kind}, ${walk(l.m)}`, value: l.name })) },
        source: OSM,
        explain: "Places within 800 m of the station. Ones that share a name with the station are left out.",
      };
    },
  },
  streetPhoto("photo.street", 0, "A street nearby", "Taken within a few minutes' walk of the station. Buildings, shop signs and elevated tracks all narrow down the part of the city."),
  streetPhoto("photo.street_2", 1, "Another street nearby", "Taken from a second spot within a few minutes' walk of the station."),
  {
    id: "photo.above",
    category: "visual",
    build: ({ region, complex }) => ({
      typeId: "photo.above",
      category: "visual",
      title: "The station from above",
      render: {
        kind: "photo", src: `/api/v1/imagery/${aerialToken({ region, complexId: complex.id })}`, alt: "Aerial photo of the blocks around the station, without labels", ...IMAGE_SIZE, cropped: false, closeUps: true,
        credit: { by: null, source: "City of New York", year: "2024", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/" },
      },
      source: "City of New York",
      explain: "The station is at the center of the picture. Street grids, rooftops, parks, water and elevated tracks all point to the spot, so this hint comes last.",
    }),
  },
  {
    id: "give.lines",
    category: "giveaway",
    build: ({ complex }) => ({
      typeId: "give.lines",
      category: "giveaway",
      title: complex.lines.length > 1 ? "The lines that stop here" : "The line that stops here",
      render: { kind: "markers", lines: complex.lines },
      source: GTFS,
      explain: "With the map cut down this far, the lines usually leave only a few stations.",
    }),
  },
  {
    id: "give.next_stops",
    category: "giveaway",
    build: ({ region, features }) => {
      const all = getComplexes(region);
      const items = features.neighbors.flatMap((n) => {
        const c = all.find((x) => x.id === n.id);
        return c ? [{ label: n.lines.map((l) => routeLabel(region, l)).join(", ") + " train", value: c.name }] : [];
      });
      if (!items.length) return null;
      return {
        typeId: "give.next_stops",
        category: "giveaway",
        title: items.length > 1 ? "One stop away" : "The only station one stop away",
        render: { kind: "stat_list", items },
        source: GTFS,
        explain: "These are the neighboring stations.",
      };
    },
  },
];
