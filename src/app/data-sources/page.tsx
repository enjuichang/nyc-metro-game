export default function DataSources() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12 space-y-4">
      <h1 className="text-3xl font-bold">Data sources</h1>
      <ul className="list-disc pl-5 space-y-2 text-sm">
        <li>Stations, lines, schedules and connections: MTA GTFS static subway feed. Used under the MTA developer terms.</li>
        <li>Neighborhoods and boroughs: NYC Department of City Planning Neighborhood Tabulation Areas (simplified by NYC DOHMH Environmental Health), NYC Open Data.</li>
        <li>Who lives near a station, household income, place of birth and how people get to work: U.S. Census Bureau, American Community Survey 2020–2024 5-year estimates (tables B03002, B19013, B05002, B08301), with 2020 TIGER/Line census tracts. Each tract counts in proportion to how much of it lies within 400 m of the station. This product uses Census Bureau data but is not endorsed or certified by the Census Bureau.</li>
        <li>2024 presidential vote: NYC Board of Elections results by election district, with election district boundaries from NYC Department of City Planning, weighted the same way.</li>
        <li>Riders entering each station: MTA Subway Hourly Ridership, data.ny.gov (State of New York open data), averaged over the latest 12 months.</li>
        <li>Street View and satellite images: Google Maps. They are loaded from Google when a hint opens and are never stored by the game.</li>
        <li>Base map: © OpenStreetMap contributors, tiles by OpenFreeMap.</li>
      </ul>
      <p className="text-sm text-muted">Next Stop is not affiliated with or endorsed by the Metropolitan Transportation Authority. Route colors identify lines inside the game only.</p>
    </div>
  );
}
