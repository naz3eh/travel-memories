-- Isolated preview only. No live backfill: ambiguous legacy handles stay put.
alter table public.profiles add column if not exists username_source text not null default 'legacy_unknown'
  check (username_source in ('email_alias', 'chosen', 'auto_v1', 'legacy_unknown'));
alter table public.profiles drop constraint if exists profiles_username_check;
alter table public.profiles add constraint profiles_username_check
  check (username ~ '^[a-z0-9_]([a-z0-9._]{0,28}[a-z0-9_])?$');

create table if not exists public.passport_handle_aliases (
  handle text primary key check (handle ~ '^[a-z0-9_]([a-z0-9._]{0,28}[a-z0-9_])?$'),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.passport_handle_aliases enable row level security;
revoke all on public.passport_handle_aliases from anon, authenticated;
create index if not exists passport_handle_aliases_owner on public.passport_handle_aliases(profile_id);

create or replace function public.reserve_passport_handle() returns trigger
language plpgsql security definer set search_path = '' as $$
declare handle_to_lock text;
begin
  -- Older clients resend username on ordinary profile saves. Preserve existing
  -- handles, including historical reserved names, unless the owner renames.
  if tg_op = 'UPDATE' and new.username is not distinct from old.username then
    return new;
  end if;
  -- Serialize a rename with simultaneous claims of either name. A check alone
  -- would allow an INSERT waiting on the old unique username to steal its alias.
  for handle_to_lock in
    select distinct h from unnest(array[new.username, case when tg_op = 'UPDATE' then old.username else new.username end]) as names(h) order by h
  loop
    perform pg_advisory_xact_lock(hashtextextended('travel-memories-handle:' || handle_to_lock, 0));
  end loop;
  if new.username in ('demo', 'sam', 'maya') or exists (
    select 1 from public.passport_handle_aliases a where a.handle = new.username and a.profile_id <> new.id
  ) then raise exception 'That passport handle is reserved.' using errcode = '23505'; end if;
  return new;
end;
$$;
create trigger reserve_passport_handle before insert or update of username on public.profiles
for each row execute function public.reserve_passport_handle();

create or replace function public.remember_previous_passport_handle() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.username is distinct from new.username then
    insert into public.passport_handle_aliases(handle, profile_id) values(old.username, new.id)
      on conflict (handle) do nothing;
  end if;
  return new;
end;
$$;
create trigger remember_previous_passport_handle after update of username on public.profiles
for each row execute function public.remember_previous_passport_handle();

create or replace function public.is_passport_handle_available(p_handle text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_handle ~ '^[a-z0-9_]([a-z0-9._]{0,28}[a-z0-9_])?$'
    and p_handle not in ('demo', 'sam', 'maya')
    and not exists (select 1 from public.profiles p where p.username = p_handle and p.id is distinct from auth.uid())
    and not exists (select 1 from public.passport_handle_aliases a where a.handle = p_handle and a.profile_id is distinct from auth.uid());
$$;
revoke all on function public.is_passport_handle_available(text) from public;
grant execute on function public.is_passport_handle_available(text) to authenticated;

create or replace function public.resolve_passport_handle(p_handle text) returns text
language sql stable security definer set search_path = '' as $$
  with candidates as (
    select id from public.profiles where username = p_handle
    union select profile_id from public.passport_handle_aliases where handle = p_handle
  )
  select p.username from candidates c join public.profiles p on p.id = c.id
    where p.id = auth.uid() or p.visibility in ('public', 'unlisted') limit 1;
$$;
revoke all on function public.resolve_passport_handle(text) from public;
grant execute on function public.resolve_passport_handle(text) to anon, authenticated;

create or replace function public.migrate_my_generated_handle(p_alias text) returns text
language plpgsql security definer set search_path = '' as $$
declare owner public.profiles%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '28000'; end if;
  select * into owner from public.profiles where id = auth.uid() for update;
  if not found then return null; end if;
  -- Never infer intent from a numeric-looking suffix or edit unknown records.
  if owner.username_source <> 'auto_v1' or owner.username = p_alias or
    not coalesce(public.is_passport_handle_available(p_alias), false) then return owner.username; end if;
  begin
    update public.profiles set username = p_alias, username_source = 'email_alias' where id = owner.id;
  exception when unique_violation then return owner.username;
  end;
  return p_alias;
end;
$$;
revoke all on function public.migrate_my_generated_handle(text) from public;
grant execute on function public.migrate_my_generated_handle(text) to authenticated;
revoke all on function public.reserve_passport_handle() from public;
revoke all on function public.remember_previous_passport_handle() from public;
