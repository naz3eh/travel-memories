-- Every public profile with at least one visited country is on the leaderboard.
-- There is no opt-in any more: leaderboard_opt_in and leaderboard_consent_version
-- stay on profiles but nothing reads them. Account deletion still sets the
-- profile private (0009), which keeps it off the board.

-- 1. get_public_passport (0013) gains count-only memory stubs and the full
--    score context, so public profile pages score exactly like the owner view,
--    the leaderboard and share cards. Otherwise unchanged from 0013.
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
    -- One stub per visible memory, so scoring counts them: a sequence number
    -- and its country only (no real id, title, note, photo or date).
    'memories', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.n::text, 'country_code', m.country_code) order by m.n)
      from (
        select row_number() over (order by mm.id) as n, mm.country_code
        from public.memories mm where mm.profile_id = p.id and not mm.is_hidden
      ) m
    ), '[]'::jsonb),
    -- Same score inputs the owner view uses, as counts and years only.
    'scoreContext', jsonb_build_object(
      'countedMemories', (
        select count(distinct (upper(m.country_code::text), coalesce(m.visited_date::text, m.id::text)))
        from public.memories m where m.profile_id = p.id and not m.is_hidden
      ),
      'memoryYears', coalesce((
        select jsonb_object_agg(m.n::text, extract(year from m.visited_date)::int)
        from (
          select row_number() over (order by mm.id) as n, mm.visited_date
          from public.memories mm where mm.profile_id = p.id and not mm.is_hidden
        ) m
        where m.visited_date is not null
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
revoke all on function public.get_public_passport(text) from public;
grant execute on function public.get_public_passport(text) to anon, authenticated;

-- 2. The leaderboard read is anon-callable, so it returns only the page-safe
--    get_public_passport shape (no owner id, no hidden rows, dates masked).
create or replace function public.list_leaderboard_passports(page_offset integer default 0)
returns setof jsonb language sql stable security definer set search_path = '' as $$
  select public.get_public_passport(p.username)
  from public.profiles p
  where p.visibility = 'public'
    and exists (
      select 1 from public.visited_countries vc
      where vc.profile_id = p.id and not vc.is_hidden and vc.status = 'visited'
    )
  order by p.username
  limit 250 offset greatest(page_offset, 0);
$$;
revoke execute on function public.list_leaderboard_passports(integer) from public;
grant execute on function public.list_leaderboard_passports(integer) to anon, authenticated;

-- 3. The atomic save: new profiles no longer default leaderboard_opt_in to
--    false (the column is not null, so they get true). Body unchanged from
--    0010 apart from that one default.
create or replace function public.save_passport_changes(
  p_user_id uuid,
  p_profile jsonb,
  p_upserts jsonb,
  p_deletes jsonb
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_profile_exists boolean;
  v_previous_revision text;
  v_share_card_data_version uuid;
  v_deleted_stamp_photos jsonb := '[]'::jsonb;
  v_deleted_memory_photos jsonb := '[]'::jsonb;
  v_row_count integer;
  v_expected_count integer;
begin
  if auth.uid() is null or auth.uid() <> p_user_id then
    raise exception 'Only the account owner may save this passport.' using errcode = '42501';
  end if;

  if p_profile is not null and p_profile ? 'leaderboard_consent_version'
    and p_profile->>'leaderboard_consent_version' is not null
    and p_profile->>'leaderboard_consent_version' not in ('0', '1') then
    raise exception 'Invalid leaderboard consent version.' using errcode = '22023';
  end if;

  select p.share_card_revision
    into v_previous_revision
    from public.profiles as p
    where p.id = p_user_id
    for update;
  v_profile_exists := found;

  if not v_profile_exists then
    if p_profile is null then
      raise exception 'Passport profile does not exist.' using errcode = 'P0002';
    end if;

    insert into public.profiles (
      id, username, username_source, display_name, home_country_code, bio, cover_color,
      visibility, count_territories, hide_exact_dates, leaderboard_opt_in,
      leaderboard_consent_version, preferred_album_view, theme_mode
    ) values (
      p_user_id,
      p_profile->>'username',
      coalesce(nullif(p_profile->>'username_source', ''), 'legacy_unknown'),
      p_profile->>'display_name',
      coalesce(p_profile->>'home_country_code', 'IN')::char(2),
      coalesce(p_profile->>'bio', ''),
      coalesce(p_profile->>'cover_color', 'navy'),
      coalesce(p_profile->>'visibility', 'private'),
      coalesce((p_profile->>'count_territories')::boolean, false),
      coalesce((p_profile->>'hide_exact_dates')::boolean, false),
      coalesce((p_profile->>'leaderboard_opt_in')::boolean, true),
      (p_profile->>'leaderboard_consent_version')::integer,
      coalesce(p_profile->>'preferred_album_view', 'passport'),
      coalesce(p_profile->>'theme_mode', 'day')
    );
  else
    update public.profiles as p
    set username = case when p_profile ? 'username' then p_profile->>'username' else p.username end,
        username_source = case
          when p_profile ? 'username_source' and p_profile->>'username_source' is not null
            then p_profile->>'username_source'
          else p.username_source
        end,
        display_name = case when p_profile ? 'display_name' then p_profile->>'display_name' else p.display_name end,
        home_country_code = case when p_profile ? 'home_country_code' then (p_profile->>'home_country_code')::char(2) else p.home_country_code end,
        bio = case when p_profile ? 'bio' then p_profile->>'bio' else p.bio end,
        cover_color = case when p_profile ? 'cover_color' then p_profile->>'cover_color' else p.cover_color end,
        visibility = case when p_profile ? 'visibility' then p_profile->>'visibility' else p.visibility end,
        count_territories = case when p_profile ? 'count_territories' then (p_profile->>'count_territories')::boolean else p.count_territories end,
        hide_exact_dates = case when p_profile ? 'hide_exact_dates' then (p_profile->>'hide_exact_dates')::boolean else p.hide_exact_dates end,
        leaderboard_opt_in = case when p_profile ? 'leaderboard_opt_in' then (p_profile->>'leaderboard_opt_in')::boolean else p.leaderboard_opt_in end,
        leaderboard_consent_version = case when p_profile ? 'leaderboard_consent_version' then (p_profile->>'leaderboard_consent_version')::integer else p.leaderboard_consent_version end,
        preferred_album_view = case when p_profile ? 'preferred_album_view' then p_profile->>'preferred_album_view' else p.preferred_album_view end,
        theme_mode = case when p_profile ? 'theme_mode' then p_profile->>'theme_mode' else p.theme_mode end
    where p.id = p_user_id;
  end if;

  select coalesce(jsonb_agg(s.redacted_image_url) filter (where s.redacted_image_url is not null), '[]'::jsonb)
    into v_deleted_stamp_photos
    from public.stamps as s
    where s.profile_id = p_user_id and s.id in (
      select value::uuid from jsonb_array_elements_text(coalesce(p_deletes->'stamps', '[]'::jsonb)) as ids(value)
    );
  select coalesce(jsonb_agg(m.photo_url) filter (where m.photo_url is not null), '[]'::jsonb)
    into v_deleted_memory_photos
    from public.memories as m
    where m.profile_id = p_user_id and m.id in (
      select value::uuid from jsonb_array_elements_text(coalesce(p_deletes->'memories', '[]'::jsonb)) as ids(value)
    );

  delete from public.journey_legs where profile_id = p_user_id and id in (
    select value::uuid from jsonb_array_elements_text(coalesce(p_deletes->'journey_legs', '[]'::jsonb)) as ids(value)
  );
  delete from public.visited_countries where profile_id = p_user_id and country_code in (
    select value::char(2) from jsonb_array_elements_text(coalesce(p_deletes->'visited_countries', '[]'::jsonb)) as ids(value)
  );
  delete from public.stamps where profile_id = p_user_id and id in (
    select value::uuid from jsonb_array_elements_text(coalesce(p_deletes->'stamps', '[]'::jsonb)) as ids(value)
  );
  delete from public.memories where profile_id = p_user_id and id in (
    select value::uuid from jsonb_array_elements_text(coalesce(p_deletes->'memories', '[]'::jsonb)) as ids(value)
  );
  delete from public.land_borders where profile_id = p_user_id and id in (
    select value::uuid from jsonb_array_elements_text(coalesce(p_deletes->'land_borders', '[]'::jsonb)) as ids(value)
  );

  insert into public.journey_legs as stored (
    id, profile_id, journey_id, mode, origin_code, origin_name, origin_country_code, origin_lat, origin_lng,
    destination_code, destination_name, destination_country_code, destination_lat, destination_lng,
    diverted_to_code, carrier_code, carrier_name, service_number, equipment, registration, distance_km,
    duration_min, departure_date, departure_time, scheduled_departure_time, arrival_date, arrival_time,
    seat, seat_type, cabin_class, reason, notes, external_id, source, is_hidden
  )
  select x.id, p_user_id, x.journey_id, x.mode, x.origin_code, x.origin_name, x.origin_country_code,
    x.origin_lat, x.origin_lng, x.destination_code, x.destination_name, x.destination_country_code,
    x.destination_lat, x.destination_lng, x.diverted_to_code, x.carrier_code, x.carrier_name,
    x.service_number, x.equipment, x.registration, x.distance_km, x.duration_min, x.departure_date,
    x.departure_time, x.scheduled_departure_time, x.arrival_date, x.arrival_time, x.seat, x.seat_type,
    x.cabin_class, x.reason, x.notes, x.external_id, x.source, coalesce(x.is_hidden, false)
  from jsonb_to_recordset(coalesce(p_upserts->'journey_legs', '[]'::jsonb)) as x(
    id uuid, journey_id uuid, mode text, origin_code text, origin_name text, origin_country_code char(2),
    origin_lat double precision, origin_lng double precision, destination_code text, destination_name text,
    destination_country_code char(2), destination_lat double precision, destination_lng double precision,
    diverted_to_code text, carrier_code text, carrier_name text, service_number text, equipment text,
    registration text, distance_km double precision, duration_min integer, departure_date date,
    departure_time text, scheduled_departure_time text, arrival_date date, arrival_time text, seat text,
    seat_type text, cabin_class text, reason text, notes text, external_id text, source text, is_hidden boolean
  )
  on conflict (id) do update set
    journey_id = excluded.journey_id, mode = excluded.mode, origin_code = excluded.origin_code,
    origin_name = excluded.origin_name, origin_country_code = excluded.origin_country_code,
    origin_lat = excluded.origin_lat, origin_lng = excluded.origin_lng, destination_code = excluded.destination_code,
    destination_name = excluded.destination_name, destination_country_code = excluded.destination_country_code,
    destination_lat = excluded.destination_lat, destination_lng = excluded.destination_lng,
    diverted_to_code = excluded.diverted_to_code, carrier_code = excluded.carrier_code,
    carrier_name = excluded.carrier_name, service_number = excluded.service_number, equipment = excluded.equipment,
    registration = excluded.registration, distance_km = excluded.distance_km, duration_min = excluded.duration_min,
    departure_date = excluded.departure_date, departure_time = excluded.departure_time,
    scheduled_departure_time = excluded.scheduled_departure_time, arrival_date = excluded.arrival_date,
    arrival_time = excluded.arrival_time, seat = excluded.seat, seat_type = excluded.seat_type,
    cabin_class = excluded.cabin_class, reason = excluded.reason, notes = excluded.notes,
    external_id = excluded.external_id, source = excluded.source, is_hidden = excluded.is_hidden
  where stored.profile_id = p_user_id;
  get diagnostics v_row_count = row_count;
  v_expected_count := jsonb_array_length(coalesce(p_upserts->'journey_legs', '[]'::jsonb));
  if v_row_count <> v_expected_count then raise exception 'Flight row is not owned by this account.' using errcode = '42501'; end if;

  insert into public.visited_countries as stored (profile_id, country_code, visit_year, status, is_hidden)
  select p_user_id, x.country_code, x.visit_year, coalesce(x.status, 'visited'), coalesce(x.is_hidden, false)
  from jsonb_to_recordset(coalesce(p_upserts->'visited_countries', '[]'::jsonb)) as x(
    country_code char(2), visit_year integer, status text, is_hidden boolean
  )
  on conflict (profile_id, country_code) do update set
    visit_year = excluded.visit_year, status = excluded.status, is_hidden = excluded.is_hidden;

  insert into public.stamps as stored (
    id, profile_id, country_code, kind, direction, port_of_entry, stamped_date, year_only,
    redacted_image_url, template_id, ink_color, is_hidden, notes
  )
  select x.id, p_user_id, x.country_code, x.kind, x.direction, x.port_of_entry, x.stamped_date,
    x.year_only, x.redacted_image_url, x.template_id, x.ink_color, coalesce(x.is_hidden, false), x.notes
  from jsonb_to_recordset(coalesce(p_upserts->'stamps', '[]'::jsonb)) as x(
    id uuid, country_code char(2), kind text, direction text, port_of_entry text, stamped_date date,
    year_only integer, redacted_image_url text, template_id text, ink_color text, is_hidden boolean, notes text
  )
  on conflict (id) do update set
    country_code = excluded.country_code, kind = excluded.kind, direction = excluded.direction,
    port_of_entry = excluded.port_of_entry, stamped_date = excluded.stamped_date, year_only = excluded.year_only,
    redacted_image_url = coalesce(excluded.redacted_image_url, stored.redacted_image_url),
    template_id = excluded.template_id, ink_color = excluded.ink_color, is_hidden = excluded.is_hidden,
    notes = excluded.notes
  where stored.profile_id = p_user_id;
  get diagnostics v_row_count = row_count;
  v_expected_count := jsonb_array_length(coalesce(p_upserts->'stamps', '[]'::jsonb));
  if v_row_count <> v_expected_count then raise exception 'Stamp row is not owned by this account.' using errcode = '42501'; end if;

  insert into public.memories as stored (
    id, profile_id, serial_number, title, place_name, country_code, visited_date, note, photo_url, is_hidden
  )
  select x.id, p_user_id, x.serial_number, x.title, x.place_name, x.country_code, x.visited_date,
    x.note, x.photo_url, coalesce(x.is_hidden, false)
  from jsonb_to_recordset(coalesce(p_upserts->'memories', '[]'::jsonb)) as x(
    id uuid, serial_number integer, title text, place_name text, country_code char(2), visited_date date,
    note text, photo_url text, is_hidden boolean
  )
  on conflict (id) do update set
    serial_number = excluded.serial_number, title = excluded.title, place_name = excluded.place_name,
    country_code = excluded.country_code, visited_date = excluded.visited_date, note = excluded.note,
    photo_url = excluded.photo_url, is_hidden = excluded.is_hidden
  where stored.profile_id = p_user_id;
  get diagnostics v_row_count = row_count;
  v_expected_count := jsonb_array_length(coalesce(p_upserts->'memories', '[]'::jsonb));
  if v_row_count <> v_expected_count then raise exception 'Memory row is not owned by this account.' using errcode = '42501'; end if;

  insert into public.land_borders as stored (
    id, profile_id, country_a, country_b, crossed_date, crossing_name, is_hidden
  )
  select x.id, p_user_id, x.country_a, x.country_b, x.crossed_date, x.crossing_name, coalesce(x.is_hidden, false)
  from jsonb_to_recordset(coalesce(p_upserts->'land_borders', '[]'::jsonb)) as x(
    id uuid, country_a char(2), country_b char(2), crossed_date date, crossing_name text, is_hidden boolean
  )
  on conflict (id) do update set
    country_a = excluded.country_a, country_b = excluded.country_b, crossed_date = excluded.crossed_date,
    crossing_name = excluded.crossing_name, is_hidden = excluded.is_hidden
  where stored.profile_id = p_user_id;
  get diagnostics v_row_count = row_count;
  v_expected_count := jsonb_array_length(coalesce(p_upserts->'land_borders', '[]'::jsonb));
  if v_row_count <> v_expected_count then raise exception 'Border row is not owned by this account.' using errcode = '42501'; end if;

  select p.share_card_data_version into v_share_card_data_version
  from public.profiles as p where p.id = p_user_id;

  return jsonb_build_object(
    'share_card_data_version', v_share_card_data_version,
    'previous_share_card_revision', v_previous_revision,
    'deleted_stamp_photos', v_deleted_stamp_photos,
    'deleted_memory_photos', v_deleted_memory_photos
  );
end;
$$;

revoke all on function public.save_passport_changes(uuid, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.save_passport_changes(uuid, jsonb, jsonb, jsonb) to authenticated;
