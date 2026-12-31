-- Newer Supabase projects may not expose new public tables to the API roles by default, so every table the
-- app uses gets an explicit grant. Row level security (set in earlier migrations) still applies on top.

-- The server (service role) does all the game's reads and writes.
grant select, insert, update, delete on
  public.region, public.route, public.station_complex, public.complex_adjacency, public.profile,
  public.daily_attempt, public.daily_session, public.duel_match, public.duel_queue, public.duel_rating
  to service_role;
grant select on public.daily_leaderboard, public.daily_user_stats to service_role;
grant execute on function public.claim_duel_opponent(uuid, uuid) to service_role;

-- Clients: only what the RLS policies are written to allow.
grant select on public.region, public.route, public.profile, public.duel_rating to anon, authenticated;
grant select on public.daily_attempt, public.daily_user_stats to authenticated;
grant update (handle, display_name, avatar_url, home_region_id) on public.profile to authenticated;
