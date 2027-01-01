-- The leaderboard page shows scores only after you finish the day's puzzle. The page reads this view with the
-- service role, so browsers don't need it: without this, anyone with the public key could read it directly.
revoke all on public.daily_leaderboard from anon, authenticated;
alter view public.daily_leaderboard set (security_invoker = true);

-- Trigger function only: nobody should be able to call it through the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
