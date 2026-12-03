-- Public passport pages for every visitor (signed in or not).
--
-- 1. get_public_passport: the read path for /@username. Unlike
--    get_passport_by_username (which returns the whole profile row, including
--    the auth user id), it returns only what the page renders: no ids of the
--    owner, no email, no hidden rows, no memories (not shown yet), and dates
--    masked to the year when the owner hides exact dates. Public and unlisted
--    profiles only; private ones return null.
create or replace function public.get_public_passport(p_username text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'profile', jsonb_build_object(
      'username', p.username,
      'display_name', p.display_name,
      'home_country_code', p.home_country_code,
      'bio', coalesce(p.bio, ''),
      'cover_color', p.cover_color,
      'visibility', p.visibility,
      'count_territories', p.count_territories,
      'hide_exact_dates', p.hide_exact_dates,
      'preferred_album_view', p.preferred_album_view
    ),
    'visitedCountries', coalesce((
      select jsonb_agg(jsonb_build_object(
        'country_code', vc.country_code,
        'status', vc.status,
        'visit_year', vc.visit_year
      ))
      from public.visited_countries vc
      where vc.profile_id = p.id and not vc.is_hidden
    ), '[]'::jsonb),
    'stamps', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'country_code', s.country_code,
        'kind', s.kind,
        'direction', s.direction,
        'port_of_entry', s.port_of_entry,
        'stamped_date', case when p.hide_exact_dates then null else s.stamped_date end,
        'year_only', coalesce(s.year_only, extract(year from s.stamped_date)::int),
        'redacted_image_url', s.redacted_image_url,
        'template_id', s.template_id,
        'ink_color', s.ink_color,
        'ink_verified', s.ink_verified,
        'notes', s.notes
      ))
      from public.stamps s
      where s.profile_id = p.id and not s.is_hidden
    ), '[]'::jsonb),
    'legs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id,
        'mode', l.mode,
        'origin_code', l.origin_code,
        'origin_name', l.origin_name,
        'destination_code', l.destination_code,
        'destination_name', l.destination_name,
        'diverted_to_code', l.diverted_to_code,
        'carrier_code', l.carrier_code,
        'carrier_name', l.carrier_name,
        'service_number', l.service_number,
        'equipment', l.equipment,
        'distance_km', l.distance_km,
        'duration_min', l.duration_min,
        'departure_date', case when p.hide_exact_dates
          then make_date(extract(year from l.departure_date)::int, 1, 1) else l.departure_date end,
        'cabin_class', l.cabin_class,
        'source', l.source
      ))
      from public.journey_legs l
      where l.profile_id = p.id and not l.is_hidden
        and (l.journey_id is null or exists (
          select 1 from public.journeys j where j.id = l.journey_id and not j.is_hidden))
    ), '[]'::jsonb),
    'landBorders', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id,
        'country_a', b.country_a,
        'country_b', b.country_b,
        'crossed_date', case when p.hide_exact_dates then null else b.crossed_date end,
        'crossing_name', b.crossing_name
      ))
      from public.land_borders b
      where b.profile_id = p.id and not b.is_hidden
    ), '[]'::jsonb),
    -- Same score inputs the leaderboard and share cards use, as counts only.
    'scoreContext', jsonb_build_object(
      'countedMemories', (
        select count(distinct (upper(m.country_code::text), coalesce(m.visited_date::text, m.id::text)))
        from public.memories m where m.profile_id = p.id and not m.is_hidden
      ),
      'memoryYears', '{}'::jsonb,
      'memoryDaysByYear', coalesce((
        select jsonb_object_agg(counts.year, counts.days) from (
          select extract(year from m.visited_date)::int as year,
            count(distinct (upper(m.country_code::text), m.visited_date)) as days
          from public.memories m
          where m.profile_id = p.id and not m.is_hidden and m.visited_date is not null
          group by extract(year from m.visited_date)::int
        ) counts
      ), '{}'::jsonb),
      'borderYears', '{}'::jsonb
    )
  )
  from public.profiles p
  where p.username = lower(p_username) and p.visibility in ('public', 'unlisted')
  limit 1;
$$;
revoke all on function public.get_public_passport(text) from public;
grant execute on function public.get_public_passport(text) to anon, authenticated;

-- 2. Stamp photos (already redacted before upload) become public-read so visitor
--    pages can show them by stable URL. Object names are {owner}/{stamp id}.{ext};
--    hidden stamps' ids are never published. Writes stay owner-only through the
--    existing storage.objects policies, and a public bucket does not allow listing.
update storage.buckets set public = true where id = 'stamps-redacted';
