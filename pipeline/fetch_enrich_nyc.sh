#!/usr/bin/env bash
# Download the public inputs for pipeline/enrich_nyc.py into .cache/ (gitignored).
# Needs network access to www2.census.gov, data.ny.gov, vote.nyc, services5.arcgis.com and rrgtfsfeeds.s3.amazonaws.com.
# No API keys are needed: ACS comes from the bulk table-based summary files, not api.census.gov.
#
# Usage: pipeline/fetch_enrich_nyc.sh [ACS_YEAR] [RIDERSHIP_END_EXCLUSIVE]
#   ACS_YEAR defaults to 2024 (ACS 2020-2024 5-year). The ridership window is the 365 days before the end date,
#   which defaults to the day after the latest hour in the dataset.
set -euo pipefail
cd "$(dirname "$0")/.."
C=.cache
YEAR=${1:-2024}
mkdir -p $C/acs $C/tiger $C/ridership $C/elections $C/gtfs

if [ ! -f $C/gtfs/stops.txt ]; then
  curl -sSL -o $C/gtfs_subway.zip https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip
  unzip -oq $C/gtfs_subway.zip -d $C/gtfs
fi

# ACS tables, keeping only NYC tracts (counties 005 047 061 081 085) and the New York city place row
for t in b03002 b19013 b05002 b08301 b05005 b07003; do
  curl -sSL "https://www2.census.gov/programs-surveys/acs/summary_file/$YEAR/table-based-SF/data/5YRData/acsdt5y$YEAR-$t.dat" \
    | awk -F'|' 'NR==1 || $1 ~ /^1400000US36(005|047|061|081|085)/ || $1=="1600000US3651000"' > $C/acs/$t.dat
done
curl -sSL -o $C/tiger/tl_2020_36_tract.zip https://www2.census.gov/geo/tiger/TIGER2020/TRACT/tl_2020_36_tract.zip

# Ridership: aggregate server-side (SoQL) instead of downloading ~50M raw rows
if [ -n "${2:-}" ]; then END=$2; else
  MAX=$(curl -sS "https://data.ny.gov/resource/5wq4-mkjj.json?\$select=max(transit_timestamp)%20as%20m" | python3 -c "import json,sys;print(json.load(sys.stdin)[0]['m'][:10])")
  END=$(python3 -c "import datetime as d;print(d.date.fromisoformat('$MAX')+d.timedelta(days=1))")
fi
START=$(python3 -c "import datetime as d;print(d.date.fromisoformat('$END')-d.timedelta(days=365))")
echo "{\"start\":\"$START\",\"end\":\"$END\"}" > $C/ridership/window.json
curl -sS -G "https://data.ny.gov/resource/5wq4-mkjj.json" \
  --data-urlencode "\$select=station_complex_id,date_extract_dow(transit_timestamp) as dow,date_extract_hh(transit_timestamp) as hh,sum(ridership) as riders" \
  --data-urlencode "\$where=transit_mode='subway' AND transit_timestamp >= '${START}T00:00:00' AND transit_timestamp < '${END}T00:00:00'" \
  --data-urlencode "\$group=station_complex_id,dow,hh" --data-urlencode "\$limit=200000" -o $C/ridership/agg.json
curl -sS "https://data.ny.gov/resource/39hk-dx4f.json?\$limit=1000" -o $C/ridership/stations.json

# 2024 presidential results by election district (NYC BOE) and ED boundaries (NYC DCP)
curl -sSL -o $C/elections/pres_ed.csv \
  "https://www.vote.nyc/sites/default/files/pdf/election_results/2024/20241105General%20Election/00000100000Citywide%20President%20Vice%20President%20Citywide%20EDLevel.csv"
ED=https://services5.arcgis.com/GfwWNkhOj9bNBqoJ/arcgis/rest/services/NYC_Election_Districts/FeatureServer/0/query
for off in 0 1000 2000 3000 4000 5000; do
  curl -sS "$ED?where=1%3D1&outFields=ElectDist&outSR=4326&f=geojson&resultOffset=$off&resultRecordCount=1000" -o $C/elections/ed_$off.geojson
done
echo "done: window $START .. $END"
