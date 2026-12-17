-- Duels (doc 03, 07 §5). The whole match state is one jsonb row, written only by the server
-- (service role) with compare-and-set on `version`. Clients never read this table directly:
-- it holds the answers. They poll the API, which returns a per-player view.
create table public.duel_match (
  id uuid primary key,
  code text not null,
  status text not null,
  state jsonb not null,
  version int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index duel_match_code_idx on public.duel_match(code, created_at desc);
alter table public.duel_match enable row level security;
-- No policies: only the service role can read or write.
