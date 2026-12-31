import { Page } from "@/components/Page";

export default function DataSources() {
  return (
    <Page title="Data sources" wide>
      <ul className="list-disc space-y-2 pl-5">
        <li>Stations, lines, schedules and connections: MTA GTFS static subway feed. Used under the MTA developer terms.</li>
        <li>Neighborhoods and boroughs: NYC Department of City Planning Neighborhood Tabulation Areas (simplified by NYC DOHMH Environmental Health), NYC Open Data.</li>
        <li>Who lives near a station, household income, place of birth and how people get to work: U.S. Census Bureau, American Community Survey 2020–2024 5-year estimates (tables B03002, B19013, B05002, B08301), with 2020 TIGER/Line census tracts. Each tract counts in proportion to how much of it lies within 400 m of the station. This product uses Census Bureau data but is not endorsed or certified by the Census Bureau.</li>
        <li>2024 presidential vote: NYC Board of Elections results by election district, with election district boundaries from NYC Department of City Planning, weighted the same way.</li>
        <li>Riders entering each station: MTA Subway Hourly Ridership, data.ny.gov (State of New York open data), averaged over the latest 12 months.</li>
        <li>Base map: drawn for this game from the neighborhood shapes and MTA data above, with nearby counties from the U.S. Census Bureau (via us-atlas). Streets, when you zoom in: © OpenStreetMap contributors, © OpenMapTiles, tiles by OpenFreeMap.</li>
        <li>Fonts: Lilita One and Overpass, both under the SIL Open Font License.</li>
      </ul>
      <p className="mt-4 text-sm text-muted">Next Stop is not affiliated with or endorsed by the Metropolitan Transportation Authority. Route colors identify lines inside the game only.</p>
    </Page>
  );
}
