-- Score visible travel without disclosing dates or reversible day hashes.
-- Only opted-in, explicitly confirmed public profiles enter this definer RPC.
-- The existing public-reader RPC still masks dates and hidden rows in the data;
-- these extra inputs expose only distinct-day counts and year-only membership.
create or replace function public.list_leaderboard_passports(page_offset integer default 0)
returns setof jsonb language sql stable security definer set search_path = '' as $$
  select public.get_passport_by_username(p.username) || jsonb_build_object(
    'scoreContext', jsonb_build_object(
      'countedMemories', (
        select count(distinct (upper(m.country_code::text), coalesce(m.visited_date::text, m.id::text)))
        from public.memories m where m.profile_id = p.id and not m.is_hidden
      ),
      'memoryYears', coalesce((
        select jsonb_object_agg(m.id::text, extract(year from m.visited_date)::int)
        from public.memories m
        where m.profile_id = p.id and not m.is_hidden and m.visited_date is not null
      ), '{}'::jsonb),
      'memoryDaysByYear', coalesce((
        select jsonb_object_agg(counts.year, counts.days) from (
          select extract(year from m.visited_date)::int as year,
            count(distinct (upper(m.country_code::text), m.visited_date)) as days
          from public.memories m
          where m.profile_id = p.id and not m.is_hidden and m.visited_date is not null
          group by extract(year from m.visited_date)::int
        ) counts
      ), '{}'::jsonb),
      'borderYears', coalesce((
        select jsonb_object_agg(b.id::text, extract(year from b.crossed_date)::int)
        from public.land_borders b
        where b.profile_id = p.id and not b.is_hidden and b.crossed_date is not null
      ), '{}'::jsonb)
    )
  )
  from public.profiles p
  where p.visibility = 'public' and p.leaderboard_opt_in and p.leaderboard_consent_version = 1
  order by p.username
  limit 250 offset greatest(page_offset, 0);
$$;
revoke execute on function public.list_leaderboard_passports(integer) from public;
grant execute on function public.list_leaderboard_passports(integer) to anon, authenticated;
