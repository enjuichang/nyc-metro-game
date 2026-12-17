-- Quick match queue (doc 03 §2). First in, first matched; ratings-based pairing comes with ranked play.
create table public.duel_queue (
  ticket uuid primary key,
  name text not null,
  token_hash text not null,
  user_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  match_id uuid
);
create index duel_queue_waiting_idx on public.duel_queue(created_at) where match_id is null;
alter table public.duel_queue enable row level security;
-- No policies: only the service role can read or write.

-- Atomically pair p_ticket with the oldest live waiting ticket and stamp both with p_match.
-- Returns the opponent's row, or nothing if nobody is waiting (or p_ticket was already matched).
create function public.claim_duel_opponent(p_ticket uuid, p_match uuid)
returns table (ticket uuid, name text, token_hash text, user_id uuid, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  other public.duel_queue;
begin
  -- tidy up abandoned tickets
  delete from public.duel_queue q where q.match_id is null and q.last_seen < now() - interval '1 hour';
  perform 1 from public.duel_queue q where q.ticket = p_ticket and q.match_id is null for update;
  if not found then return; end if;
  select * into other from public.duel_queue q
   where q.ticket <> p_ticket and q.match_id is null and q.last_seen > now() - interval '10 seconds'
   order by q.created_at limit 1 for update skip locked;
  if other.ticket is null then return; end if;
  update public.duel_queue q set match_id = p_match where q.ticket in (p_ticket, other.ticket);
  return query select other.ticket, other.name, other.token_hash, other.user_id, other.created_at;
end $$;
revoke all on function public.claim_duel_opponent(uuid, uuid) from public, anon, authenticated;
