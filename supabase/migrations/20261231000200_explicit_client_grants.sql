-- Some projects still give anon/authenticated full table privileges by default. Reset to exactly what clients
-- need, so row level security isn't the only thing protecting answers and hint data.
revoke all on
  public.region, public.route, public.station_complex, public.complex_adjacency, public.profile,
  public.daily_attempt, public.daily_session, public.duel_match, public.duel_queue, public.duel_rating,
  public.daily_user_stats
  from anon, authenticated;
grant select on public.region, public.route, public.profile, public.duel_rating to anon, authenticated;
grant select on public.daily_attempt, public.daily_user_stats to authenticated;
grant update (handle, display_name, avatar_url, home_region_id) on public.profile to authenticated;
