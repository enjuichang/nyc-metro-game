-- Next Stop: initial schema (docs 07 §3, 08, 09). Region-agnostic: NYC is just rows.
create extension if not exists postgis;
create extension if not exists citext;

-- ---------- geography & transit ----------
create table public.region (
  id text primary key,
  name text not null,
  timezone text not null,
  country text not null,
  config jsonb not null default '{}',
  active boolean not null default true
);

create table public.route (
  id text not null,
  region_id text not null references public.region(id),
  label text not null,
  color_hex text not null,
  text_color_hex text not null,
  name text,
  primary key (region_id, id)
);

create table public.station_complex (
  id text primary key,
  region_id text not null references public.region(id),
  name text not null,
  aliases text[] not null default '{}',
  lines text[] not null default '{}',
  borough text,
  centroid geography(Point, 4326) not null,
  features jsonb not null default '{}',
  active boolean not null default true
);
create index station_complex_region_idx on public.station_complex(region_id);
create index station_complex_centroid_idx on public.station_complex using gist(centroid);

create table public.complex_adjacency (
  complex_a text not null references public.station_complex(id),
  complex_b text not null references public.station_complex(id),
  lines text[] not null,
  primary key (complex_a, complex_b)
);

-- ---------- users ----------
create table public.profile (
  id uuid primary key references auth.users(id) on delete cascade,
  handle citext unique,
  display_name text,
  avatar_url text,
  home_region_id text references public.region(id) default 'nyc',
  created_at timestamptz not null default now()
);

-- Create a profile row whenever someone signs up (Google or email).
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profile (id, display_name, avatar_url)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
          new.raw_user_meta_data->>'avatar_url');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- daily play ----------
create table public.daily_attempt (
  id uuid primary key default gen_random_uuid(),
  region_id text not null references public.region(id),
  puzzle_date date not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null,
  finished_at timestamptz not null,
  hints_revealed int not null,
  wrong_guesses int not null,
  solved boolean not null,
  final_guess_complex_id text references public.station_complex(id),
  distance_m int,
  score int not null,
  scoring_version text not null,
  flagged boolean not null default false,
  created_at timestamptz not null default now(),
  unique (region_id, puzzle_date, user_id)
);
create index daily_attempt_board_idx on public.daily_attempt(region_id, puzzle_date, score desc);
create index daily_attempt_user_idx on public.daily_attempt(user_id, puzzle_date);

-- Leaderboard (doc 09 §2): score desc, then fewer hints, then faster, then earlier.
create view public.daily_leaderboard with (security_invoker = false) as
select a.region_id, a.puzzle_date, a.user_id, p.display_name, p.handle, p.avatar_url,
       a.score, a.hints_revealed, a.wrong_guesses, a.solved,
       rank() over (partition by a.region_id, a.puzzle_date
                    order by a.score desc, a.hints_revealed asc,
                             (a.finished_at - a.started_at) asc, a.finished_at asc) as rank
from public.daily_attempt a
join public.profile p on p.id = a.user_id
where not a.flagged;

-- Per-user stats derived from attempts (doc 09 §1). Streaks are computed in the app for now.
create view public.daily_user_stats with (security_invoker = true) as
select user_id, region_id, count(*) as played, count(*) filter (where solved) as solved,
       round(avg(score)) as avg_score, max(puzzle_date) as last_played_date
from public.daily_attempt group by user_id, region_id;

-- ---------- row level security ----------
alter table public.region enable row level security;
alter table public.route enable row level security;
alter table public.station_complex enable row level security;
alter table public.complex_adjacency enable row level security;
alter table public.profile enable row level security;
alter table public.daily_attempt enable row level security;

create policy "regions are public" on public.region for select using (true);
create policy "routes are public" on public.route for select using (true);
-- station_complex.features holds hint data; only the server (service role) reads it.
create policy "profiles are public" on public.profile for select using (true);
create policy "users edit own profile" on public.profile for update using (auth.uid() = id);
create policy "users read own attempts" on public.daily_attempt for select using (auth.uid() = user_id);
-- Attempts are written only by the server with the service role, which bypasses RLS.

grant select on public.daily_leaderboard to anon, authenticated;
