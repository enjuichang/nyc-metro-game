export default function DataSources() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12 space-y-4">
      <h1 className="text-3xl font-bold">Data sources</h1>
      <ul className="list-disc pl-5 space-y-2 text-sm">
        <li>Stations, lines, schedules and connections: MTA GTFS static subway feed. Used under the MTA developer terms.</li>
        <li>Neighborhoods and boroughs: NYC Department of City Planning Neighborhood Tabulation Areas (simplified by NYC DOHMH Environmental Health), NYC Open Data.</li>
        <li>Base map: © OpenStreetMap contributors, tiles by OpenFreeMap.</li>
      </ul>
      <p className="text-sm text-muted">Next Stop is not affiliated with or endorsed by the Metropolitan Transportation Authority. Route colors identify lines inside the game only.</p>
    </div>
  );
}
