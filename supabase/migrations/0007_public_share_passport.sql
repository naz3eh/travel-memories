-- Publicly shareable, database-derived score context without hidden records or private dates.
create or replace function public.get_public_share_passport(p_username text)
returns jsonb language sql stable security definer set search_path = '' as $$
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
  where p.username = lower(p_username) and p.visibility in ('public', 'unlisted')
  limit 1;
$$;
revoke execute on function public.get_public_share_passport(text) from public;
grant execute on function public.get_public_share_passport(text) to anon, authenticated;
