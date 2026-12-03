-- Enumerate only discoverable, opted-in passports. The existing public-reader
-- RPC masks hidden items and exact dates; never use an owner's auth session here.
create or replace function public.list_leaderboard_passports(page_offset integer default 0)
returns setof jsonb language sql stable security invoker set search_path = '' as $$
  select public.get_passport_by_username(p.username)
  from public.profiles p
  where p.visibility = 'public' and p.leaderboard_opt_in
  order by p.username
  limit 250 offset greatest(page_offset, 0);
$$;
grant execute on function public.list_leaderboard_passports(integer) to anon, authenticated;
