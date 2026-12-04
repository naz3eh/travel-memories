-- Google profile photo as the passport avatar.
--
-- Only the Google image URL is stored (no file copy). It is read from the
-- verified auth user's metadata on the server, never taken from the client,
-- and only kept while the owner's choice is 'google'. Choosing the mascot
-- clears it, so public reads (which return the profile row) can never expose it.

alter table public.profiles
  add column avatar_source text not null default 'google'
    check (avatar_source in ('google', 'mascot')),
  add column avatar_url text
    check (avatar_url is null or avatar_url ~ '^https://[a-z0-9-]+\.googleusercontent\.com/[^\s"''<>]+$'),
  add constraint profiles_avatar_follows_choice check (avatar_source = 'google' or avatar_url is null);

-- The Google picture for a user, or null if missing or not a Google image URL.
create function public.google_avatar_url(p_user_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when url ~ '^https://[a-z0-9-]+\.googleusercontent\.com/[^\s"''<>]+$' then url end
  from (
    select coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture') as url
    from auth.users u where u.id = p_user_id
  ) metadata;
$$;
revoke all on function public.google_avatar_url(uuid) from public, anon, authenticated;

-- New passports start with the photo (default choice 'google').
create function public.default_profile_avatar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.avatar_source = 'google' and new.avatar_url is null then
    new.avatar_url := public.google_avatar_url(new.id);
  end if;
  return new;
end;
$$;
create trigger default_profile_avatar before insert on public.profiles
for each row execute function public.default_profile_avatar();

-- Refresh the caller's photo from their Google account (run on each sign-in / app load).
create function public.sync_my_avatar() returns text
language plpgsql security definer set search_path = '' as $$
declare v_url text;
begin
  update public.profiles p
  set avatar_url = case when p.avatar_source = 'google' then public.google_avatar_url(p.id) end
  where p.id = auth.uid()
    and p.avatar_url is distinct from case when p.avatar_source = 'google' then public.google_avatar_url(p.id) end;
  select p.avatar_url into v_url from public.profiles p where p.id = auth.uid();
  return v_url;
end;
$$;
revoke all on function public.sync_my_avatar() from public, anon;
grant execute on function public.sync_my_avatar() to authenticated;

-- Account settings choice: 'google' (photo) or 'mascot' (photo URL removed).
create function public.set_my_avatar_source(p_source text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_url text;
begin
  if p_source not in ('google', 'mascot') then
    raise exception 'Invalid avatar choice.' using errcode = '22023';
  end if;
  update public.profiles p
  set avatar_source = p_source,
      avatar_url = case when p_source = 'google' then public.google_avatar_url(p.id) end
  where p.id = auth.uid()
  returning p.avatar_url into v_url;
  return v_url;
end;
$$;
revoke all on function public.set_my_avatar_source(text) from public, anon;
grant execute on function public.set_my_avatar_source(text) to authenticated;

-- A photo change is not a card change: share cards show the mascot, so don't
-- re-version (and stale) the stored card when only the avatar moves.
create or replace function public.invalidate_profile_share_card()
returns trigger language plpgsql set search_path = public as $$
begin
  if (to_jsonb(new) - array['share_card_revision', 'share_card_data_version', 'updated_at', 'avatar_url', 'avatar_source'])
     is distinct from
     (to_jsonb(old) - array['share_card_revision', 'share_card_data_version', 'updated_at', 'avatar_url', 'avatar_source']) then
    new.share_card_data_version := gen_random_uuid();
    new.share_card_revision := null;
  end if;
  return new;
end;
$$;

-- But public pages must still refresh when the photo changes (e.g. switching to
-- the mascot must drop the Google URL from cached pages promptly).
alter table public.public_cache_revisions add column avatar_url text;
create or replace function public.claim_public_cache_revalidation()
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  insert into public.public_cache_revisions (profile_id, data_version, card_revision, avatar_url)
  select p.id, p.share_card_data_version, p.share_card_revision, p.avatar_url
  from public.profiles p where p.id = (select auth.uid())
  on conflict (profile_id) do update
  set data_version = excluded.data_version, card_revision = excluded.card_revision, avatar_url = excluded.avatar_url
  where public.public_cache_revisions.data_version is distinct from excluded.data_version
     or public.public_cache_revisions.card_revision is distinct from excluded.card_revision
     or public.public_cache_revisions.avatar_url is distinct from excluded.avatar_url;
  return found;
end;
$$;

-- Public profile pages show the photo (already null when the owner chose the mascot).
-- Same function as 0015 plus avatar_url. The leaderboard reads this function and
-- compare read paths return the profile row, so both include it automatically.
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
      'preferred_album_view', p.preferred_album_view,
      'avatar_url', p.avatar_url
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

-- Existing passports get their current Google photo now (default choice 'google').
update public.profiles p set avatar_url = public.google_avatar_url(p.id)
where p.avatar_source = 'google' and p.avatar_url is distinct from public.google_avatar_url(p.id);
