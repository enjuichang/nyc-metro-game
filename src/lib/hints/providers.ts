import "server-only";
import type { ComplexFeatures } from "../region.server";
import { getComplexes, getRoutes } from "../region";
import { bearingDeg, compass, distanceKm } from "../geo";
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
const routeLabel = (region: string, id: string) => getRoutes(region).find((r) => r.id === id)?.label ?? id;

export const PROVIDERS: HintProvider[] = [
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
