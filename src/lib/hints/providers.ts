import "server-only";
import { getEnrichMeta, type ComplexFeatures } from "../region.server";
import { getComplexes, getRoutes } from "../region";
import { bearingDeg, compass, distanceKm } from "../geo";
import { IMAGE_SIZE, imageryEnabled, imageryToken, type ImageryKind } from "../imagery";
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
  /** 1 = hardest … 8 = giveaway */
  baseTier: number;
  /** Always in the ladder when it has data */
  pinned?: boolean;
  build: (ctx: HintContext) => HintPayload | null;
};

const GTFS = "MTA GTFS static schedule (weekday service)";
const ANCHORS: Record<string, { name: string; lat: number; lon: number }> = {
  nyc: { name: "Times Sq", lat: 40.7557, lon: -73.9871 },
};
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

const googleImage = (region: string, complexId: string, kind: ImageryKind, alt: string) => ({
  kind: "google_image" as const,
  src: `/api/v1/imagery/${imageryToken({ region, complexId, kind })}`,
  alt,
  ...IMAGE_SIZE,
});

export const PROVIDERS: HintProvider[] = [
  {
    id: "census.race_ethnicity",
    category: "demographic",
    baseTier: 1,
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
    baseTier: 1.5,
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
    baseTier: 2,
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
    baseTier: 2,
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
    baseTier: 2,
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
    baseTier: 2,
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
    baseTier: 3,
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
    baseTier: 3,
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
    baseTier: 3,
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
    baseTier: 3,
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
    baseTier: 4,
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
    baseTier: 5,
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
    id: "map.satellite",
    category: "built_env",
    baseTier: 5.5,
    pinned: true,
    build: ({ region, complex }) => {
      if (!imageryEnabled()) return null;
      return {
        typeId: "map.satellite",
        category: "built_env",
        title: "The station from above",
        render: googleImage(region, complex.id, "satellite", "Satellite image of the blocks around the station, without labels"),
        source: "Google Maps",
        explain: "The station is at the center of the picture. Street grids, rooftops, parks, water and elevated tracks all narrow down the part of the city.",
      };
    },
  },
  {
    id: "photo.street_view",
    category: "visual",
    baseTier: 6,
    pinned: true,
    build: ({ region, complex }) => {
      if (!imageryEnabled()) return null;
      return {
        typeId: "photo.street_view",
        category: "visual",
        title: "The street outside",
        render: googleImage(region, complex.id, "street", "Street View photo taken near the station, looking away from it"),
        source: "Google Maps Street View",
        explain: "Taken from the street spot closest to the station, looking away from it so the station's own signs are less likely to be in the picture.",
      };
    },
  },
  {
    id: "geo.from_anchor",
    category: "built_env",
    baseTier: 6,
    build: ({ region, complex }) => {
      const a = ANCHORS[region];
      if (!a) return null;
      const d = distanceKm(a.lat, a.lon, complex.lat, complex.lon);
      const dir = compass(bearingDeg(a.lat, a.lon, complex.lat, complex.lon));
      const band = d < 1 ? "under 1 km" : d < 3 ? "1 to 3 km" : d < 6 ? "3 to 6 km" : d < 10 ? "6 to 10 km" : d < 15 ? "10 to 15 km" : "more than 15 km";
      return {
        typeId: "geo.from_anchor",
        category: "built_env",
        title: `Where it is, measured from ${a.name}`,
        render: { kind: "stat_list", items: [{ label: "Straight-line distance", value: band }, { label: "Direction", value: dir }] },
        source: "Station coordinates from MTA GTFS",
        explain: `${a.name} is the center of the map for this hint. Distance is given as a band so it narrows things down without pinpointing the station.`,
      };
    },
  },
  {
    id: "give.borough_neighborhood",
    category: "giveaway",
    baseTier: 7,
    build: ({ features }) => {
      if (!features.borough) return null;
      return {
        typeId: "give.borough_neighborhood",
        category: "giveaway",
        title: "Borough and neighborhood",
        render: { kind: "stat_list", items: [{ label: "Borough", value: features.borough }, ...(features.neighborhood ? [{ label: "Neighborhood area", value: features.neighborhood }] : [])] },
        source: "NYC Dept. of City Planning Neighborhood Tabulation Areas",
        explain: "Neighborhood Tabulation Areas are the city's planning neighborhoods. Their names can differ from what locals call a place.",
      };
    },
  },
  {
    id: "give.lines_adjacent",
    category: "giveaway",
    baseTier: 8,
    build: ({ region, complex, features }) => {
      const all = getComplexes(region);
      const names = features.neighbors
        .map((n) => {
          const c = all.find((x) => x.id === n.id);
          return c ? `${c.name} (${n.lines.map((l) => routeLabel(region, l)).join(", ")})` : null;
        })
        .filter(Boolean) as string[];
      return {
        typeId: "give.lines_adjacent",
        category: "giveaway",
        title: "Lines and next stops",
        render: { kind: "markers", lines: complex.lines, caption: names.length ? `Next stops: ${names.join(" · ")}` : undefined },
        source: GTFS,
        explain: "The last hint names the lines and the neighboring stations, so every puzzle can be solved.",
      };
    },
  },
];
