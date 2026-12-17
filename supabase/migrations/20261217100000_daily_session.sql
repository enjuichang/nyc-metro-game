-- Server-side daily state for signed-in players. Guests keep their state in a signed cookie, but a cookie
-- can be cleared, so a signed-in player's attempt lives here: one per user, region and day, and it can't be
-- restarted. Written only by the server (service role).
create table public.daily_session (
  user_id uuid not null references auth.users(id) on delete cascade,
  region_id text not null references public.region(id),
  puzzle_date date not null,
  state jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, region_id, puzzle_date)
);
alter table public.daily_session enable row level security;
-- No policies: only the service role can read or write.
