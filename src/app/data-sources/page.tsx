import type { Metadata } from "next";
import { Page } from "@/components/Page";

export const metadata: Metadata = { title: "Data sources · Next Stop" };

export default function DataSources() {
  return (
    <Page title="Data sources" wide>
      <ul className="list-disc space-y-2 pl-5">
        <li>Stations, lines, schedules and connections: MTA GTFS static subway feed. Used under the MTA developer terms.</li>
        <li>Neighborhoods and boroughs: NYC Department of City Planning Neighborhood Tabulation Areas (simplified by NYC DOHMH Environmental Health), NYC Open Data.</li>
        <li>Who lives near a station, household income, place of birth, recent arrivals and how people get to work: U.S. Census Bureau, American Community Survey 2020–2024 5-year estimates (tables B03002, B19013, B05002, B05005, B07003, B08301), with 2020 TIGER/Line census tracts. Each tract counts in proportion to how much of it lies within 400 m of the station. This product uses Census Bureau data but is not endorsed or certified by the Census Bureau.</li>
        <li>2024 presidential vote: NYC Board of Elections results by election district, with election district boundaries from NYC Department of City Planning, weighted the same way.</li>
        <li>Riders entering each station: MTA Subway Hourly Ridership, data.ny.gov (State of New York open data), averaged over the latest 12 months.</li>
        <li>Shops, landmarks, tracks, building heights and water near a station: © OpenStreetMap contributors, © OpenMapTiles, by way of OpenFreeMap. Volunteers record these, so some places are missing.</li>
        <li>Street View and satellite images: Google Maps. They are loaded from Google when a hint opens and are never stored by the game.</li>
        <li>Base map: drawn for this game. Shoreline, parks, streets and buildings © OpenStreetMap contributors, © OpenMapTiles, by way of OpenFreeMap. Subway lines and borough shapes come from the MTA and NYC data above.</li>
        <li>Weather on the home page: the latest reading from the weather station in Central Park, or from LaGuardia or JFK airport when Central Park has none, by way of the Aviation Weather Center and the National Weather Service (NOAA). Day and night follow the sun in New York City. We never ask for or use your location.</li>
        <li>Fonts: Jersey 10 and Pixelify Sans, both under the SIL Open Font License.</li>
      </ul>
      <p className="mt-4 text-sm text-muted">Next Stop is not affiliated with or endorsed by the Metropolitan Transportation Authority. Route colors identify lines inside the game only.</p>
    </Page>
  );
}
