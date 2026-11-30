-- Travel Memories MVP — Multi-Modal Travel Passport Schema
-- Run in Supabase SQL Editor or via `supabase db push`

create extension if not exists pgcrypto;

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{2,30}$'),
  display_name text not null,
  home_country_code char(2) not null default 'IN',
  home_country_changed_at timestamptz,
  bio text default '',
  cover_color text not null default 'navy' check (cover_color in ('navy', 'coral', 'sand')),
  visibility text not null default 'private' check (visibility in ('public', 'unlisted', 'private')),
  count_territories boolean not null default false,
  hide_exact_dates boolean not null default false,
  leaderboard_opt_in boolean not null default true,
  preferred_album_view text not null default 'passport' check (preferred_album_view in ('passport', 'grid')),
  theme_mode text not null default 'day' check (theme_mode in ('day', 'night')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Visited countries (supports visited vs transit per MTP rule, plus territories)
create table if not exists public.visited_countries (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  country_code char(2) not null,
  visit_year int check (visit_year is null or (visit_year >= 1900 and visit_year <= 2100)),
  status text not null default 'visited' check (status in ('visited', 'transit')),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  unique (profile_id, country_code)
);

create index if not exists idx_visited_countries_profile on public.visited_countries(profile_id);

-- 3. Stamps (real redacted derivatives + generated original art; originals never stored publicly)
create table if not exists public.stamps (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  country_code char(2) not null,
  kind text not null check (kind in ('real', 'generated')),
  direction text not null default 'entry' check (direction in ('entry', 'exit', 'both')),
  port_of_entry text default '',
  stamped_date date,
  year_only int check (year_only is null or (year_only >= 1900 and year_only <= 2100)),
  redacted_image_url text,
  template_id text,
  ink_color text,
  ink_verified boolean not null default false,
  is_hidden boolean not null default false,
  notes text default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_stamps_profile on public.stamps(profile_id);

-- 4. Memories (POAP-style web collectibles with sequential serial per traveller)
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  serial_number int not null,
  title text not null,
  place_name text not null,
  country_code char(2) not null,
  visited_date date,
  note text default '',
  photo_url text,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  unique (profile_id, serial_number)
);

create index if not exists idx_memories_profile on public.memories(profile_id);

-- 5. Multi-modal Journeys & Legs (flights today; trains, ferries, drives, treks in Phase 3 without migration)
create table if not exists public.journeys (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  started_at date,
  ended_at date,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.journey_legs (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid references public.journeys(id) on delete set null,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  mode text not null default 'flight' check (
    mode in ('flight', 'train', 'sleeper_train', 'bus', 'ferry', 'drive', 'motorbike', 'cycle', 'hike', 'other')
  ),
  origin_code text not null,
  origin_name text default '',
  origin_country_code char(2),
  origin_lat double precision,
  origin_lng double precision,
  destination_code text not null,
  destination_name text default '',
  destination_country_code char(2),
  destination_lat double precision,
  destination_lng double precision,
  diverted_to_code text,
  carrier_code text default '',
  carrier_name text default '',
  service_number text default '',
  equipment text default '',
  registration text default '',
  distance_km double precision not null default 0,
  duration_min int,
  departure_date date not null,
  departure_time text,
  arrival_time text,
  seat text default '',
  seat_type text check (seat_type is null or seat_type in ('window', 'aisle', 'middle')),
  cabin_class text check (cabin_class is null or cabin_class in ('economy', 'premium_economy', 'business', 'first', 'private')),
  reason text check (reason is null or reason in ('leisure', 'business', 'crew', 'other')),
  notes text default '',
  external_id text,
  source text not null default 'manual' check (source in ('manual', 'flighty', 'openflights', 'myfr24')),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_journey_legs_profile on public.journey_legs(profile_id);
create unique index if not exists idx_journey_legs_external_dedup
  on public.journey_legs(profile_id, source, external_id)
  where external_id is not null;

-- 6. Land borders (unique country pairs)
create table if not exists public.land_borders (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  country_a char(2) not null,
  country_b char(2) not null,
  crossed_date date,
  crossing_name text default '',
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  check (country_a < country_b),
  unique (profile_id, country_a, country_b)
);

-- 7. Follows (for Following leaderboard and friend comparisons)
create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

-- 8. Row Level Security
alter table public.profiles enable row level security;
alter table public.visited_countries enable row level security;
alter table public.stamps enable row level security;
alter table public.memories enable row level security;
alter table public.journeys enable row level security;
alter table public.journey_legs enable row level security;
alter table public.land_borders enable row level security;
alter table public.follows enable row level security;

-- Prevent owners from self-granting ink_verified (only service_role review pipeline may set it)
create or replace function public.guard_stamp_ink_verified()
returns trigger language plpgsql as $$
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    if tg_op = 'INSERT' then
      new.ink_verified := false;
    elsif tg_op = 'UPDATE' then
      new.ink_verified := old.ink_verified;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_stamp_ink_verified on public.stamps;
create trigger trg_guard_stamp_ink_verified
  before insert or update on public.stamps
  for each row execute function public.guard_stamp_ink_verified();

-- Preserve hidden state on legs if an owner deletes a hidden parent journey
create or replace function public.preserve_hidden_journey_legs()
returns trigger language plpgsql as $$
begin
  if old.is_hidden then
    update public.journey_legs
    set is_hidden = true
    where journey_id = old.id;
  end if;
  return old;
end;
$$;

drop trigger if exists trg_preserve_hidden_journey_legs on public.journeys;
create trigger trg_preserve_hidden_journey_legs
  before delete on public.journeys
  for each row execute function public.preserve_hidden_journey_legs();

-- Helper: can viewer see publicly listed profile? (unlisted requires share link RPC)
create or replace function public.can_view_public_profile(target_profile_id uuid)
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.profiles p
    where p.id = target_profile_id
      and (p.visibility = 'public' or p.id = auth.uid())
  );
$$;

-- Profiles policies: only 'public' profiles are discoverable via direct table queries;
-- 'unlisted' profiles are accessed solely via get_passport_by_username(username)
create policy "Public profiles are discoverable" on public.profiles
  for select using (visibility = 'public' or id = auth.uid());
create policy "Users can insert own profile" on public.profiles
  for insert with check (id = auth.uid());
create policy "Users can update own profile" on public.profiles
  for update using (id = auth.uid());

-- Visited countries policies (owner direct access; public readers use masked views/RPC)
create policy "View visible countries" on public.visited_countries
  for select using (profile_id = auth.uid() or (not is_hidden and public.can_view_public_profile(profile_id)));
create policy "Manage own countries" on public.visited_countries
  for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- Stamps, memories, journeys, legs, borders: owner-only on raw tables so hide_exact_dates
-- and parent journey visibility cannot be bypassed via direct Data API queries
create policy "Owners view own stamps" on public.stamps
  for select using (profile_id = auth.uid());
create policy "Manage own stamps" on public.stamps
  for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());

create policy "Owners view own memories" on public.memories
  for select using (profile_id = auth.uid());
create policy "Manage own memories" on public.memories
  for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());

create policy "Owners view own journeys" on public.journeys
  for select using (profile_id = auth.uid());
create policy "Manage own journeys" on public.journeys
  for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());

create policy "Owners view own journey legs" on public.journey_legs
  for select using (profile_id = auth.uid());
create policy "Manage own journey legs" on public.journey_legs
  for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());

create policy "Owners view own land borders" on public.land_borders
  for select using (profile_id = auth.uid());
create policy "Manage own land borders" on public.land_borders
  for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- Follows policies
create policy "View follows" on public.follows for select using (true);
create policy "Manage own follows" on public.follows
  for all using (follower_id = auth.uid()) with check (follower_id = auth.uid());

-- Privacy-safe RPC for public & unlisted passports: masks exact dates when hide_exact_dates = true
-- and filters out legs belonging to hidden parent journeys.
create or replace function public.get_passport_by_username(p_username text)
returns jsonb language plpgsql stable security definer as $$
declare
  v_profile public.profiles%rowtype;
  v_is_owner boolean;
begin
  select * into v_profile from public.profiles where username = lower(p_username);
  if not found then
    return null;
  end if;

  v_is_owner := (auth.uid() is not null and auth.uid() = v_profile.id);
  if v_profile.visibility = 'private' and not v_is_owner then
    return null;
  end if;

  return jsonb_build_object(
    'profile', to_jsonb(v_profile),
    'visitedCountries', coalesce((
      select jsonb_agg(to_jsonb(vc))
      from public.visited_countries vc
      where vc.profile_id = v_profile.id and (v_is_owner or not vc.is_hidden)
    ), '[]'::jsonb),
    'stamps', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'country_code', s.country_code,
        'kind', s.kind,
        'direction', s.direction,
        'port_of_entry', s.port_of_entry,
        'stamped_date', case when not v_is_owner and v_profile.hide_exact_dates then null else s.stamped_date end,
        'year_only', coalesce(s.year_only, extract(year from s.stamped_date)::int),
        'redacted_image_url', s.redacted_image_url,
        'template_id', s.template_id,
        'ink_color', s.ink_color,
        'ink_verified', s.ink_verified,
        'notes', s.notes
      ))
      from public.stamps s
      where s.profile_id = v_profile.id and (v_is_owner or not s.is_hidden)
    ), '[]'::jsonb),
    'memories', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id,
        'serial_number', m.serial_number,
        'title', m.title,
        'place_name', m.place_name,
        'country_code', m.country_code,
        'visited_date', case when not v_is_owner and v_profile.hide_exact_dates then null else m.visited_date end,
        'note', m.note,
        'photo_url', m.photo_url
      ))
      from public.memories m
      where m.profile_id = v_profile.id and (v_is_owner or not m.is_hidden)
    ), '[]'::jsonb),
    'legs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id,
        'journey_id', l.journey_id,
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
        'departure_date', case when not v_is_owner and v_profile.hide_exact_dates then make_date(extract(year from l.departure_date)::int, 1, 1) else l.departure_date end,
        'seat', l.seat,
        'seat_type', l.seat_type,
        'cabin_class', l.cabin_class,
        'source', l.source
      ))
      from public.journey_legs l
      where l.profile_id = v_profile.id
        and (
          v_is_owner
          or (
            not l.is_hidden
            and (
              l.journey_id is null
              or exists (
                select 1 from public.journeys j
                where j.id = l.journey_id and not j.is_hidden
              )
            )
          )
        )
    ), '[]'::jsonb),
    'landBorders', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id,
        'country_a', b.country_a,
        'country_b', b.country_b,
        'crossed_date', case when not v_is_owner and v_profile.hide_exact_dates then null else b.crossed_date end,
        'crossing_name', b.crossing_name
      ))
      from public.land_borders b
      where b.profile_id = v_profile.id and (v_is_owner or not b.is_hidden)
    ), '[]'::jsonb)
  );
end;
$$;

-- Storage buckets: private (public = false) so hidden items / private profiles cannot leak via static URLs;
-- served via short-lived signed URLs after authorization checks.
insert into storage.buckets (id, name, public)
values ('stamps-redacted', 'stamps-redacted', false),
       ('memories-photos', 'memories-photos', false)
on conflict (id) do update set public = false;

-- Storage object policies: authenticated owners can upload/read/update/delete under their own {uid}/ folder
create policy "Owners can upload own stamp and memory images" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('stamps-redacted', 'memories-photos')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Owners can read own stamp and memory images" on storage.objects
  for select to authenticated
  using (
    bucket_id in ('stamps-redacted', 'memories-photos')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Owners can update own stamp and memory images" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('stamps-redacted', 'memories-photos')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Owners can delete own stamp and memory images" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('stamps-redacted', 'memories-photos')
    and (storage.foldername(name))[1] = auth.uid()::text
  );
