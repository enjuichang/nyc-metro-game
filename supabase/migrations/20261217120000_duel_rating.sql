-- Duel ratings (doc 09 §5): Glicko-2 per player and region. Quick matches between two signed-in
-- players are rated; friend matches are not. Written only by the server.
create table public.duel_rating (
  user_id uuid not null references auth.users(id) on delete cascade,
  region_id text not null references public.region(id),
  rating double precision not null default 1500,
  rd double precision not null default 350,
  vol double precision not null default 0.06,
  played int not null default 0,
  wins int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, region_id)
);
alter table public.duel_rating enable row level security;
create policy "ratings are public" on public.duel_rating for select using (true);
