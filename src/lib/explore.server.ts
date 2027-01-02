import "server-only";
import type { ExploreData, StationStats } from "./explore";
import { getComplexes } from "./region";
import { getEnrichMeta, getFeatures } from "./region.server";

const pct = (v: number | null | undefined) => (v == null ? null : Math.round(v * 100));
const nearest = (v: number | null | undefined, to: number) => (v == null ? null : Math.round(v / to) * to);
const month = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/** Every station's figures, rounded as far as the estimates deserve. Null when the region has no census data. */
export function exploreData(region: string): ExploreData | null {
  const meta = getEnrichMeta(region);
  if (!meta) return null;
  const stations: Record<string, StationStats> = {};
  for (const { id } of getComplexes(region)) {
    const f = getFeatures(region, id);
    const c = f?.census, v = f?.election_2024;
    stations[id] = {
      neighborhood: f?.neighborhood ?? null,
      values: {
        income: nearest(c?.median_income, 1000),
        hispanic: pct(c?.race.hispanic), white: pct(c?.race.white), black: pct(c?.race.black), asian: pct(c?.race.asian), other: pct(c?.race.other),
        foreign_share: pct(c?.foreign_born),
        foreign_count: c?.foreign_born == null ? null : nearest(c.foreign_born * c.population, 100),
        since_2010_share: pct(c?.newcomers?.since_2010_share), since_2010: nearest(c?.newcomers?.since_2010, 50),
        past_year_share: pct(c?.newcomers?.past_year_share), past_year: nearest(c?.newcomers?.past_year, 10),
        transit: pct(c?.commute?.transit),
        riders: f?.ridership ? nearest(f.ridership.weekday.reduce((a, b) => a + b, 0), 100) : null,
        harris: pct(v?.harris), trump: pct(v?.trump),
      },
    };
  }
  const { city, acs, ridership_window: w } = meta;
  const lastDay = new Date(Date.parse(w.end) - 86400000).toISOString().slice(0, 10); // the window's end is exclusive
  return {
    stations,
    city: {
      income: nearest(city.median_income, 1000)!,
      hispanic: pct(city.race.hispanic)!, white: pct(city.race.white)!, black: pct(city.race.black)!, asian: pct(city.race.asian)!,
      foreign_share: pct(city.foreign_born)!, since_2010_share: pct(city.newcomers.since_2010_share)!, past_year_share: pct(city.newcomers.past_year_share)!, transit: pct(city.transit_commute)!, harris: pct(city.harris_2024)!,
    },
    sources: {
      acs: `U.S. Census Bureau, ${acs.replace(/(\d)-(\d)/, "$1–$2")} estimates`,
      vote: "NYC Board of Elections, November 2024 results",
      ridership: `MTA Subway Hourly Ridership, ${month(w.start)} to ${month(lastDay)}`,
    },
  };
}
