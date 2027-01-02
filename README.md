# Next Stop

A daily guessing game for NYC subway stations, built from the design docs in the project folder (`nyc-subway-game-docs/`).

## Run it

```bash
npm install
cp .env.example .env.local   # set GAME_SECRET to any long random string
npm run dev                  # http://localhost:3000
```

The daily game works with no database: guest attempts are kept in a signed, httpOnly cookie, and the server never sends the answer until the round ends. Supabase adds accounts, saved results and the leaderboard.

## Supabase

1. Create a project at supabase.com.
2. Run `supabase/migrations/*.sql`, then `supabase/seed.sql` (SQL editor, or `supabase db push` with the CLI). PostGIS is enabled by the migration.
3. Authentication → Sign In / Providers: turn on Email, Google and Facebook. Google needs a web OAuth client from Google Cloud and
   Facebook needs an app from developers.facebook.com. The redirect URI for both is `https://<project>.supabase.co/auth/v1/callback`.
   The login page only shows the social buttons that are turned on here.
4. Authentication → URL configuration: add `http://localhost:3000/auth/callback` and your production `/auth/callback` URL.
5. Put the project URL, publishable key and secret key in `.env.local` (see `.env.example`).

## Archive

`/archive/nyc` lists today's puzzle and the past 7 days (`ARCHIVE_DAYS` in `src/lib/archive.ts`), all playable. The oldest
one closes at midnight, New York time. Signed-in players also see older rounds they finished. A round started after its
own day, or left open for more than 24 hours, is saved but never reaches the leaderboard. Guests' rounds are kept in one
signed cookie per day for 8 days. Past puzzles use the same Google image hints, so they count toward the same daily limits.

## Street View and satellite images

Both are optional: without `GOOGLE_MAPS_API_KEY` the ladder uses the other hints.

1. In a Google Cloud project with billing on, enable **Street View Static API** and **Maps Static API**.
2. Create an API key, restrict it to those two APIs, and put it in `GOOGLE_MAPS_API_KEY`. It stays on the server.
3. Under APIs & Services → Quotas, set each API's daily request limit to 300, so a month stays under the 10,000 free images per API.

Rules from Google's terms that the code follows (`src/lib/imagery.ts`, `src/components/GoogleImagery.tsx`):
images are fetched when a hint opens and never stored, cropped or altered, and a photo is never on screen together
with the guess map, which is not a Google map. Players only see an encrypted image address, because Google's own contains the location.

## Duels

`/duel` has three ways in: create a friend match (6-letter code), join with a code, or **quick match** with the next
person looking. The server runs every timer (`src/lib/duel/engine.ts`, a pure state machine with tests). Deadlines
fire lazily on the next request, and clients poll once a second, so no background worker is needed.

- **Reconnects:** a player who stops polling for 30 s forfeits the round (treated as unsolved); the second time, the match.
- **Ratings:** Glicko-2 (`src/lib/duel/glicko2.ts`). Quick matches between two signed-in players are rated; friend matches are not.
- **Storage:** without Supabase, matches and the queue live in the dev server's memory. With Supabase they use
  `duel_match`, `duel_queue` (+ `claim_duel_opponent()`) and `duel_rating`. Run every file in `supabase/migrations/`.

Set `DUEL_STAGE_SEC=3` in `.env.local` to shorten stages while testing.

Signed-in players' daily progress is stored server-side (`daily_session`), so clearing cookies can't restart a day.
Guests keep theirs in a signed cookie and never appear on the leaderboard.

## Weather on the home page

The street on `/` shows New York's real weather and time of day. The server reads the latest report for Central Park,
then LaGuardia, then JFK, and shares one reading between all visitors for about five minutes. Sunrise and sunset are
computed from the region's `center`. If no fresh reading is available, only the time of day changes.

Each region in `src/lib/region.ts` says where its weather comes from, as a list of sources tried in order:

| Source | Covers | Host the server must reach |
|---|---|---|
| `metar` | Airports and some cities worldwide, including the US and Europe | `aviationweather.gov` |
| `nws` | US only. New York's backup | `api.weather.gov` |

Neither needs a key. **To add a city**, give its region a `weather` entry. No other weather code changes:

```ts
weather: { units: "C", sources: [{ type: "metar", stations: [["EGLC", "London City"], ["EGLL", "Heathrow"]] }] }
```

**To add a service with a different data format**, write a `Source` in `src/lib/weather/sources/` that checks the
response and returns `Reading`s (`src/lib/weather/sky.ts`), and list it in `SOURCES`. The scene only ever sees a `Reading`.
The home page itself always shows `nyc`, and the street art is New York only.

To see any other sky, open `/?weather=snow&time=night`. Weather: `clear partly cloudy drizzle rain storm snow blizzard
sleet windy fog`. Time: `day sunset night`. The art comes from `pipeline/build_weather_art.py public/art`, which reads
`street.png`, so rerun it after changing the street (needs Pillow).

## Layout

| Path | What |
|---|---|
| `pipeline/build_nyc.py` | Builds station complexes and hint features from MTA GTFS + NYC neighborhood boundaries |
| `src/data/nyc/` | Pipeline output: `complexes.json` (public), `features.json` (server only), `routes.json`, `edges.json` |
| `src/lib/hints/providers.ts` | One `HintProvider` per hint type (doc 05). Add a provider to add a hint |
| `src/lib/ladder.ts`, `daily.ts`, `engine.ts` | Ladder builder, daily station picker, daily state machine |
| `src/lib/scoring.ts` | Daily and duel scoring (docs 02 §4, 03 §4), with tests |
| `src/app/api/v1/daily/[region]/[action]` | `start`, `reveal`, `guess` |
| `supabase/` | Schema, RLS and seed data |

## Rebuilding the station data

```bash
mkdir -p .cache/gtfs && curl -L -o .cache/gtfs.zip https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip && unzip -o .cache/gtfs.zip -d .cache/gtfs
curl -L -o .cache/NTA.geo.json https://raw.githubusercontent.com/nycehs/NYC_geography/master/NTA.geo.json
pip install shapely && npm run build:data && node scripts/make-seed.mjs
```

Census, election and ridership hints come from a second step that adds to `features.json` (run it after `build:data`, which rewrites that file). No API keys are needed. The ridership query is aggregated on data.ny.gov's side and takes several minutes.

```bash
pip install shapely pyproj pyshp
npm run fetch:enrich   # ACS 5-year tables, 2020 tracts, MTA ridership, NYC BOE 2024 results, ED boundaries -> .cache/
npm run build:enrich   # writes census, election_2024 and ridership into features.json, plus enrich_meta.json
```

## Rebuilding the map and artwork

`public/maps/nyc.json` (the drawn base map) and `public/art/*.png` (the pixel art) are generated and checked in.
The commands are at the top of `pipeline/build_map.py` and `pipeline/build_art.py`. Colors, type and components follow
doc 13 (visual redesign); the tokens live in `src/app/globals.css`.

## Tests

`npm test`

Not affiliated with or endorsed by the MTA.
